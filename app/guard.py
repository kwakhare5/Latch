"""Single execution gate (Guard) for protected booking writes.

Invariant (T9): Only this module may call `.place_booking` or `.start_cart`
on a `BookingAdapter`.
"""

import hashlib
import json
from dataclasses import dataclass
from typing import Any
from uuid import UUID, uuid4

from app.adapters.base import (
    BookingAdapter,
    BookingRequest,
    Confirmed,
    Failed,
    RateLimited,
    Unknown,
)
from app.db import (
    ActionRecord,
    claim_pending_action,
    get_action,
    insert_pending_action,
    update_action_outcome,
)

NEUTRAL_BOOK_TOOL = "place_booking"
DEFAULT_MAX_STATUS_CHECKS = 7


@dataclass(frozen=True)
class GuardOutcome:
    action: ActionRecord
    deduplicated: bool


def compute_request_fingerprint(
    restaurant_id: str,
    date: str,
    slot_time: str,
    guests: int,
    deal_id: str = "",
) -> str:
    """SHA-256 of canonical compact sorted JSON for the normalized Intent."""
    canonical = {
        "restaurant_id": restaurant_id.strip().lower(),
        "date": date.strip().lower(),
        "slot_time": slot_time.strip().lower(),
        "guests": int(guests),
        "deal_id": (deal_id or "").strip().lower(),
    }
    payload = json.dumps(canonical, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


async def book_free(
    database_url: str,
    adapter: BookingAdapter,
    *,
    user_id: str,
    request: BookingRequest,
    idempotency_key: str | None = None,
) -> GuardOutcome:
    """Execute a free booking through the single Guard gate.

    Commits a `pending` row to Postgres before calling the adapter. Any
    duplicate `idempotency_key` or active Intent returns the existing row with
    `deduplicated=True` and makes zero adapter calls.
    """
    fingerprint = compute_request_fingerprint(
        restaurant_id=request.restaurant_id,
        date=request.date,
        slot_time=request.slot_time,
        guests=request.guests,
        deal_id=request.deal_id,
    )
    key = (idempotency_key or "").strip() or f"idemp-{uuid4().hex}"

    action, created = insert_pending_action(
        database_url,
        user_id=user_id,
        adapter=adapter.name,
        tool_name=NEUTRAL_BOOK_TOOL,
        request_fingerprint=fingerprint,
        idempotency_key=key,
        payment_state="not_needed",
        amount_inr=request.amount_inr,
    )
    if not created:
        return GuardOutcome(action=action, deduplicated=True)

    if not claim_pending_action(database_url, action.id):
        current = get_action(database_url, action.id) or action
        return GuardOutcome(action=current, deduplicated=True)

    try:
        result = await adapter.place_booking(request)
    except Exception as exc:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            needs_human=True,
            failure_reason=f"Unexpected adapter error: {type(exc).__name__}",
            last_response={"error_type": type(exc).__name__},
        )
        return GuardOutcome(action=updated, deduplicated=False)

    if isinstance(result, Confirmed):
        updated = update_action_outcome(
            database_url,
            action.id,
            status="confirmed",
            vendor_order_id=result.order_id,
            needs_human=False,
            last_response=result.raw,
        )
    elif isinstance(result, Failed):
        updated = update_action_outcome(
            database_url,
            action.id,
            status="failed",
            needs_human=False,
            failure_reason=result.reason,
            last_response=result.raw,
        )
    elif isinstance(result, Unknown):
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            vendor_order_id=result.order_id,
            needs_human=(result.order_id is None),
            failure_reason=result.reason,
            last_response=result.raw,
        )
    elif isinstance(result, RateLimited):
        raw: dict[str, Any] = dict(result.raw)
        if result.retry_after_s is not None:
            raw["retry_after_s"] = result.retry_after_s
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            needs_human=True,
            failure_reason=result.reason,
            last_response=raw,
        )
    else:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            needs_human=True,
            failure_reason=f"Unrecognized adapter outcome: {type(result).__name__}",
            last_response={"outcome_type": type(result).__name__},
        )

    return GuardOutcome(action=updated, deduplicated=False)


async def check_action_status(
    database_url: str,
    adapter: BookingAdapter,
    action_id: UUID,
    *,
    max_checks: int = DEFAULT_MAX_STATUS_CHECKS,
) -> ActionRecord:
    """Read-only single-row reconciliation using `adapter.get_booking_status`.

    Never calls `place_booking` or `start_cart`.
    """
    action = get_action(database_url, action_id)
    if action is None:
        raise LookupError(f"Action not found: {action_id}")

    if not action.vendor_order_id:
        if action.status == "unknown" and not action.needs_human:
            return update_action_outcome(
                database_url,
                action.id,
                status="unknown",
                needs_human=True,
                failure_reason=action.failure_reason or "Missing vendor order ID",
            )
        return action

    result = await adapter.get_booking_status(action.vendor_order_id)
    next_check_count = action.check_count + 1

    if isinstance(result, Confirmed):
        return update_action_outcome(
            database_url,
            action.id,
            status="confirmed",
            check_count=next_check_count,
            needs_human=False,
            last_response=result.raw,
        )
    if isinstance(result, Failed):
        return update_action_outcome(
            database_url,
            action.id,
            status="failed",
            check_count=next_check_count,
            needs_human=False,
            failure_reason=result.reason,
            last_response=result.raw,
        )

    raw: dict[str, Any] = dict(result.raw)
    if isinstance(result, RateLimited) and result.retry_after_s is not None:
        raw["retry_after_s"] = result.retry_after_s
    return update_action_outcome(
        database_url,
        action.id,
        status=action.status,
        check_count=next_check_count,
        needs_human=(action.needs_human or next_check_count >= max_checks),
        failure_reason=result.reason,
        last_response=raw,
    )
