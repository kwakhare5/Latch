"""Phase 2 Proof Tests (T1-T4, T8, T9) against real Postgres + StubAdapter.

Isolation rule (Q8): Every test uses a unique `user_id` (`test-<uuid>`).
Tests never TRUNCATE or DELETE from `actions`.
"""

import asyncio
from pathlib import Path
from uuid import uuid4

import pytest

from app.adapters.base import BookingRequest
from app.adapters.stub import StubAdapter
from app.config import load_settings
from app.db import (
    get_action,
    get_proof_metrics,
    insert_pending_action,
    list_actions,
    recover_pending_actions,
)
from app.guard import (
    NEUTRAL_BOOK_TOOL,
    book_free,
    check_action_status,
    compute_request_fingerprint,
)

REPO_ROOT = Path(__file__).resolve().parent.parent


def _db_url() -> str:
    return load_settings().database_url


def _test_user() -> str:
    return f"test-{uuid4().hex[:12]}"


def _sample_request(restaurant_id: str = "rest-truffles") -> BookingRequest:
    return BookingRequest(
        restaurant_id=restaurant_id,
        date="2026-12-28",
        slot_time="20:00",
        guests=4,
    )


def test_config_rejects_invalid_adapter_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ADAPTER_MODE", "invalid_mode")
    with pytest.raises(RuntimeError, match="Invalid ADAPTER_MODE"):
        load_settings(load_env_file=False)


def test_config_stub_mode_does_not_require_oauth_vars(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ADAPTER_MODE", "stub")
    monkeypatch.setenv("DATABASE_URL", "postgresql://stub:stub@localhost:5433/latch")
    monkeypatch.delenv("TOKEN_ENCRYPTION_KEY", raising=False)
    monkeypatch.delenv("SWIGGY_REDIRECT_URI", raising=False)
    cfg = load_settings(load_env_file=False)
    assert cfg.adapter_mode == "stub"


def test_t1_double_tap_only_books_once() -> None:
    db_url = _db_url()
    user_id = _test_user()
    adapter = StubAdapter()
    req = _sample_request()

    async def run() -> tuple:
        return await asyncio.gather(
            book_free(db_url, adapter, user_id=user_id, request=req),
            book_free(db_url, adapter, user_id=user_id, request=req),
        )

    first, second = asyncio.run(run())
    dedup_flags = sorted([first.deduplicated, second.deduplicated])
    assert dedup_flags == [False, True]
    assert first.action.id == second.action.id
    assert adapter.count_calls("place_booking") == 1
    assert len(list_actions(db_url, adapter="stub", user_id=user_id)) == 1


def test_t2_timeout_without_order_id_marks_unknown_needs_human() -> None:
    db_url = _db_url()
    user_id = _test_user()
    adapter = StubAdapter(default_fault="timeout_no_order")
    req = _sample_request()

    outcome = asyncio.run(book_free(db_url, adapter, user_id=user_id, request=req))
    assert outcome.deduplicated is False
    assert outcome.action.status == "unknown"
    assert outcome.action.vendor_order_id is None
    assert outcome.action.needs_human is True
    assert adapter.count_calls("place_booking") == 1


def test_t3_timeout_with_order_id_settles_to_confirmed() -> None:
    db_url = _db_url()
    user_id = _test_user()
    adapter = StubAdapter(default_fault="timeout_with_order")
    req = _sample_request()

    outcome = asyncio.run(book_free(db_url, adapter, user_id=user_id, request=req))
    assert outcome.action.status == "unknown"
    assert outcome.action.vendor_order_id is not None
    assert outcome.action.needs_human is False
    assert adapter.count_calls("place_booking") == 1

    settled = asyncio.run(check_action_status(db_url, adapter, outcome.action.id))
    assert settled.status == "confirmed"
    assert settled.vendor_order_id == outcome.action.vendor_order_id
    assert settled.check_count == 1
    assert adapter.count_calls("place_booking") == 1
    assert adapter.count_calls("get_booking_status") == 1


def test_t4_stale_retry_on_unknown_makes_zero_new_calls() -> None:
    db_url = _db_url()
    user_id = _test_user()
    adapter = StubAdapter(default_fault="timeout_with_order")
    req = _sample_request()

    first = asyncio.run(book_free(db_url, adapter, user_id=user_id, request=req))
    assert first.action.status == "unknown"

    retry = asyncio.run(book_free(db_url, adapter, user_id=user_id, request=req))
    assert retry.deduplicated is True
    assert retry.action.id == first.action.id
    assert adapter.count_calls("place_booking") == 1


def test_fresh_retry_allowed_only_after_proven_failed() -> None:
    db_url = _db_url()
    user_id = _test_user()
    adapter = StubAdapter(default_fault="error_failed")
    req = _sample_request()

    failed = asyncio.run(book_free(db_url, adapter, user_id=user_id, request=req))
    assert failed.action.status == "failed"

    adapter.set_fault("normal")
    retried = asyncio.run(book_free(db_url, adapter, user_id=user_id, request=req))
    assert retried.deduplicated is False
    assert retried.action.id != failed.action.id
    assert retried.action.status == "confirmed"
    assert adapter.count_calls("place_booking") == 2

    metrics = get_proof_metrics(db_url, adapter="stub", user_id=user_id)
    assert metrics["total_actions"] == 2
    assert metrics["failed"] == 1
    assert metrics["confirmed"] == 1


def test_t8_crash_recovery_marks_pending_unknown() -> None:
    db_url = _db_url()
    user_id = _test_user()
    req = _sample_request()
    fp = compute_request_fingerprint(
        req.restaurant_id, req.date, req.slot_time, req.guests, req.deal_id
    )

    row, created = insert_pending_action(
        db_url,
        user_id=user_id,
        adapter="stub",
        tool_name=NEUTRAL_BOOK_TOOL,
        request_fingerprint=fp,
        idempotency_key=f"crash-{uuid4().hex}",
    )
    assert created is True
    assert row.status == "pending"

    recovered = recover_pending_actions(db_url, user_id=user_id)
    assert recovered == 1

    reloaded = get_action(db_url, row.id)
    assert reloaded is not None
    assert reloaded.status == "unknown"
    assert reloaded.needs_human is True


def test_t9_grep_gate_enforces_single_gate_and_vendor_isolation() -> None:
    app_dir = REPO_ROOT / "app"
    write_call_tokens = (".place_booking", ".start_cart", ".finalize_order")
    vendor_tool_tokens = (
        '"book_table"',
        "'book_table'",
        '"create_cart"',
        "'create_cart'",
        '"confirm_order"',
        "'confirm_order'",
    )

    write_violations: list[str] = []
    vendor_violations: list[str] = []

    for py_file in sorted(app_dir.rglob("*.py")):
        rel = py_file.relative_to(REPO_ROOT).as_posix()
        text = py_file.read_text(encoding="utf-8")

        if rel != "app/guard.py":
            for lineno, line in enumerate(text.splitlines(), start=1):
                if any(tok in line for tok in write_call_tokens):
                    write_violations.append(f"{rel}:{lineno}: {line.strip()}")

        if rel != "app/adapters/dineout.py":
            for lineno, line in enumerate(text.splitlines(), start=1):
                if any(tok in line for tok in vendor_tool_tokens):
                    vendor_violations.append(f"{rel}:{lineno}: {line.strip()}")

    assert not write_violations, (
        "Adapter write calls outside app/guard.py:\n" + "\n".join(write_violations)
    )
    assert not vendor_violations, (
        "Raw vendor tool strings outside app/adapters/dineout.py:\n"
        + "\n".join(vendor_violations)
    )
