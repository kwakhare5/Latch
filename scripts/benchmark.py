"""Deterministic Stub Mode benchmark suite for Latch.

Runs three isolated workloads against local Postgres (`latch-postgres`) and
`StubAdapter` using a fresh `bench_<id>` user ID so demo rows are untouched:
  1. Concurrency storm: 50 parallel calls for the same Intent.
  2. Fault mix: 100 Intents across normal, timeouts, rate limits, and crashes.
  3. Paid UPI gate: 25 Intents proving 0 premature confirm calls before payment.

Never touches live Swiggy or production Neon. T9-safe (calls `app.guard` only).
"""

import argparse
import asyncio
import json
import sys
import time
from datetime import date as dt_date
from pathlib import Path
from uuid import uuid4

import psycopg

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.adapters.base import BookingRequest
from app.adapters.stub import StubAdapter
from app.config import load_settings
from app.db import (
    ensure_schema,
    get_proof_metrics,
    insert_pending_action,
    recover_pending_actions,
)
from app.guard import (
    NEUTRAL_BOOK_TOOL,
    book_free,
    book_paid,
    check_action_status,
    compute_request_fingerprint,
)


def _percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, round((pct / 100.0) * (len(ordered) - 1))))
    return ordered[idx]


async def run_concurrency_storm(db_url: str, user_id: str, waves: int = 50) -> dict:
    adapter = StubAdapter(default_fault="normal")
    rest_id = f"bench-storm-{uuid4().hex[:6]}"
    today = dt_date.today().isoformat()
    req = BookingRequest(restaurant_id=rest_id, date=today, slot_time="20:00", guests=2)

    async def timed_call():
        t0 = time.perf_counter()
        out = await book_free(db_url, adapter, user_id=user_id, request=req)
        return out, (time.perf_counter() - t0) * 1000.0

    t_start = time.perf_counter()
    results = await asyncio.gather(*(timed_call() for _ in range(waves)))
    wall_ms = (time.perf_counter() - t_start) * 1000.0

    outcomes = [r[0] for r in results]
    latencies = [r[1] for r in results]
    unique_action_ids = {o.action.id for o in outcomes}
    deduped = sum(1 for o in outcomes if o.deduplicated)
    booking_calls = adapter.count_calls("place_booking")
    confirmed = sum(1 for o in outcomes if o.action.status == "confirmed")

    return {
        "requests": waves,
        "unique_actions": len(unique_action_ids),
        "booking_calls": booking_calls,
        "duplicates_blocked": deduped,
        "double_bookings": max(0, booking_calls - 1),
        "confirmed_responses": confirmed,
        "p50_ms": round(_percentile(latencies, 50), 2),
        "p95_ms": round(_percentile(latencies, 95), 2),
        "wall_ms": round(wall_ms, 2),
    }


async def run_fault_mix(db_url: str, user_id: str) -> dict:
    adapter = StubAdapter()
    today = dt_date.today().isoformat()

    schedule = (
        [("normal", 40)]
        + [("timeout_with_order", 20)]
        + [("timeout_no_order", 15)]
        + [("rate_limited", 8)]
        + [("error_failed", 7)]
        + [("crash", 10)]
    )

    total_intents = 0
    calls_before = adapter.count_calls("place_booking")
    settle_targets = []
    settle_times_ms: list[float] = []
    expected_confirmed = 60  # 40 normal + 20 timeout_with_order settled

    for mode, count in schedule:
        for i in range(count):
            total_intents += 1
            rest_id = f"bench-mix-{mode}-{i}-{uuid4().hex[:4]}"
            if mode == "crash":
                fp = compute_request_fingerprint(
                    restaurant_id=rest_id,
                    date=today,
                    slot_time="20:30",
                    guests=2,
                )
                insert_pending_action(
                    db_url,
                    user_id=user_id,
                    adapter="stub",
                    tool_name=NEUTRAL_BOOK_TOOL,
                    request_fingerprint=fp,
                    idempotency_key=f"bench-crash-{uuid4().hex[:8]}",
                    payment_state="not_needed",
                )
                recover_pending_actions(db_url, user_id=user_id)
                continue

            adapter.set_fault(mode, restaurant_id=rest_id)  # type: ignore[arg-type]
            req = BookingRequest(
                restaurant_id=rest_id,
                date=today,
                slot_time="20:30",
                guests=2,
            )
            out = await book_free(db_url, adapter, user_id=user_id, request=req)
            if mode == "timeout_with_order":
                settle_targets.append(out.action.id)

    calls_during_initial = adapter.count_calls("place_booking") - calls_before

    # Settle timeout_with_order rows using read-only status checks only.
    for action_id in settle_targets:
        t0 = time.perf_counter()
        settled = await check_action_status(db_url, adapter, action_id)
        settle_times_ms.append((time.perf_counter() - t0) * 1000.0)
        assert settled.status == "confirmed", f"Expected confirmed after settle, got {settled.status}"

    calls_after_settle = adapter.count_calls("place_booking") - calls_before
    blind_retries = calls_after_settle - calls_during_initial

    metrics = get_proof_metrics(db_url, adapter="stub", user_id=user_id)
    confirmed_count = metrics["confirmed"]
    calls_per_confirmed = (
        round(calls_during_initial / confirmed_count, 2) if confirmed_count else None
    )

    return {
        "total_intents": total_intents,
        "booking_calls": calls_during_initial,
        "blind_retries": blind_retries,
        "confirmed": confirmed_count,
        "expected_confirmed": expected_confirmed,
        "unknown": metrics["unknown"],
        "failed": metrics["failed"],
        "needs_human": metrics["needs_human"],
        "unknown_rate": float(metrics["unknown_rate"] or 0.0),
        "calls_per_confirmed_normal_plus_settled": calls_per_confirmed,
        "settle_p50_ms": round(_percentile(settle_times_ms, 50), 2),
        "settle_p95_ms": round(_percentile(settle_times_ms, 95), 2),
    }


async def run_paid_upi_gate(db_url: str, user_id: str, count: int = 25) -> dict:
    adapter = StubAdapter()
    today = dt_date.today().isoformat()
    premature_confirms = 0
    held_awaiting_payment = 0
    confirmed_after_paid = 0

    for i in range(count):
        rest_id = f"bench-upi-{i}-{uuid4().hex[:4]}"
        adapter.set_fault("normal", restaurant_id=rest_id)
        adapter.set_payment_fault("normal")
        req = BookingRequest(
            restaurant_id=rest_id,
            date=today,
            slot_time="21:00",
            guests=2,
            deal_id=f"deal-{i}",
            amount_inr=500,
        )
        out = await book_paid(db_url, adapter, user_id=user_id, request=req)
        if out.action.status == "unknown" and out.action.payment_state == "pending":
            held_awaiting_payment += 1
        if i % 2 == 0:
            # Payment still pending — status check must NEVER finalize the order.
            before_finalize = adapter.count_calls("finalize_order")
            still_pending = await check_action_status(db_url, adapter, out.action.id)
            if adapter.count_calls("finalize_order") > before_finalize:
                premature_confirms += 1
            assert still_pending.status == "unknown"
        else:
            # Payment succeeds — status check may finalize once.
            assert out.action.vendor_order_id is not None
            adapter.set_payment_status(out.action.vendor_order_id, "success", auto_confirmed=False)
            done = await check_action_status(db_url, adapter, out.action.id)
            if done.status == "confirmed" and done.payment_state == "paid":
                confirmed_after_paid += 1

    return {
        "intents": count,
        "held_awaiting_payment": held_awaiting_payment,
        "premature_confirms": premature_confirms,
        "confirmed_after_paid": confirmed_after_paid,
        "total_finalize_calls": adapter.count_calls("finalize_order"),
    }


def _cleanup_user(db_url: str, user_id: str) -> int:
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM actions WHERE user_id LIKE %s", (f"{user_id}%",))
            deleted = cur.rowcount
        conn.commit()
    return deleted


async def main() -> None:
    parser = argparse.ArgumentParser(description="Run Latch Stub Mode benchmarks.")
    parser.add_argument("--cleanup", action="store_true", help="Delete benchmark rows after reporting.")
    parser.add_argument("--json", action="store_true", help="Print JSON output only.")
    args = parser.parse_args()

    settings = load_settings()
    ensure_schema(settings.database_url)
    run_id = uuid4().hex[:8]
    base_user = f"bench_{run_id}"

    storm = await run_concurrency_storm(settings.database_url, f"{base_user}_storm", waves=50)
    mix = await run_fault_mix(settings.database_url, f"{base_user}_mix")
    upi = await run_paid_upi_gate(settings.database_url, f"{base_user}_upi", count=25)

    deleted = _cleanup_user(settings.database_url, base_user) if args.cleanup else 0
    payload = {
        "run_id": run_id,
        "mode": "stub",
        "concurrency_storm": storm,
        "fault_mix": mix,
        "paid_upi_gate": upi,
        "cleaned_rows": deleted,
    }

    if args.json:
        print(json.dumps(payload, indent=2))
        return

    print(f"# Latch Stub Mode Benchmark (`run_id={run_id}`)")
    print()
    print("| Workload | Result |")
    print("|---|---|")
    print(
        f"| Concurrency storm (50 parallel, same Intent) | "
        f"`{storm['booking_calls']}` booking call, "
        f"`{storm['duplicates_blocked']}` duplicates blocked, "
        f"`{storm['double_bookings']}` double-bookings, "
        f"p50 `{storm['p50_ms']} ms`, p95 `{storm['p95_ms']} ms` |"
    )
    print(
        f"| Fault mix (100 Intents: 40 ok, 20 timeout+id, 15 timeout-no-id, 8 rate-limit, 7 failed, 10 crash) | "
        f"`{mix['confirmed']}` confirmed (incl. 20 settled), "
        f"`{mix['unknown']}` unknown (`{mix['needs_human']}` needs_human), "
        f"`{mix['failed']}` failed, "
        f"`{mix['blind_retries']}` blind retries, "
        f"settle p50 `{mix['settle_p50_ms']} ms` / p95 `{mix['settle_p95_ms']} ms` |"
    )
    print(
        f"| Paid UPI gate (25 Intents) | "
        f"`{upi['held_awaiting_payment']}/25` held Awaiting payment, "
        f"`{upi['premature_confirms']}` premature confirms, "
        f"`{upi['confirmed_after_paid']}/12` confirmed after payment |"
    )


if __name__ == "__main__":
    asyncio.run(main())
