"""Single execution gate (Guard) for protected booking writes.

Invariant (T9): Only this module may call `.place_booking`, `.start_cart`, or
`.finalize_order` on a `BookingAdapter`.
"""

import hashlib
import json
from dataclasses import dataclass
from typing import Any
from uuid import UUID, uuid4

from app.adapters.base import (
    AdapterResult,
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

    Commits a `pending` row to the database before calling the adapter. Any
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
            failure_reason="Booking response was unclear. Check status before trying again.",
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
            failure_reason="Booking response was unclear. Check status before trying again.",
            last_response={"outcome_type": type(result).__name__},
        )

    return GuardOutcome(action=updated, deduplicated=False)


def _merge_paas_meta(
    existing: dict[str, Any] | None,
    raw: dict[str, Any] | None,
) -> dict[str, Any]:
    merged: dict[str, Any] = dict(raw) if isinstance(raw, dict) else {}
    if isinstance(existing, dict):
        for key in ("paasId", "pollingIntervalInMs", "maxTimeToPollForInMs"):
            if key in existing and key not in merged:
                merged[key] = existing[key]
    return merged


def _rate_limited_raw(result: RateLimited, existing: dict[str, Any] | None = None) -> dict[str, Any]:
    raw = _merge_paas_meta(existing, result.raw)
    if result.retry_after_s is not None:
        raw["retry_after_s"] = result.retry_after_s
    return raw


def _record_pre_booking_stop(
    database_url: str,
    action_id: UUID,
    result: AdapterResult,
    *,
    cart_key: str | None = None,
) -> GuardOutcome:
    if isinstance(result, Failed):
        updated = update_action_outcome(
            database_url,
            action_id,
            status="failed",
            cart_key=cart_key,
            payment_state="failed",
            needs_human=False,
            failure_reason=result.reason,
            last_response=result.raw,
        )
    elif isinstance(result, RateLimited):
        updated = update_action_outcome(
            database_url,
            action_id,
            status="unknown",
            cart_key=cart_key,
            payment_state="created",
            needs_human=True,
            failure_reason=result.reason,
            last_response=_rate_limited_raw(result),
        )
    else:
        reason = getattr(result, "reason", f"Unrecognized outcome: {type(result).__name__}")
        raw = getattr(result, "raw", {"outcome_type": type(result).__name__})
        updated = update_action_outcome(
            database_url,
            action_id,
            status="unknown",
            cart_key=cart_key,
            payment_state="created",
            needs_human=True,
            failure_reason=reason,
            last_response=raw if isinstance(raw, dict) else {},
        )
    return GuardOutcome(action=updated, deduplicated=False)


async def book_paid(
    database_url: str,
    adapter: BookingAdapter,
    *,
    user_id: str,
    request: BookingRequest,
    idempotency_key: str | None = None,
) -> GuardOutcome:
    """Execute a paid UPI booking through the single Guard gate.

    Commits a `pending` row (`payment_state='created'`) before calling
    `start_cart`, verifies `UPI` is offered via `get_payment_options`, calls
    `place_booking(payment_method="UPI", cart_key=...)`, and leaves the Action
    at `status='unknown'`, `payment_state='pending'` awaiting Settler checks.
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
        payment_state="created",
        amount_inr=request.amount_inr,
    )
    if not created:
        return GuardOutcome(action=action, deduplicated=True)

    if not claim_pending_action(database_url, action.id):
        current = get_action(database_url, action.id) or action
        return GuardOutcome(action=current, deduplicated=True)

    # Step 1: create cart
    try:
        cart_result = await adapter.start_cart(request)
    except Exception as exc:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            payment_state="created",
            needs_human=True,
            failure_reason="Could not start cart right now.",
            last_response={"error_type": type(exc).__name__},
        )
        return GuardOutcome(action=updated, deduplicated=False)

    if not isinstance(cart_result, Confirmed):
        return _record_pre_booking_stop(database_url, action.id, cart_result)

    cart_key = cart_result.order_id
    update_action_outcome(
        database_url,
        action.id,
        status="pending",
        cart_key=cart_key,
        payment_state="created",
        last_response=cart_result.raw,
    )

    # Step 2: verify UPI payment option is available
    try:
        options_result = await adapter.get_payment_options(cart_key)
    except Exception as exc:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            cart_key=cart_key,
            payment_state="created",
            needs_human=True,
            failure_reason="Could not load payment options right now.",
            last_response={"error_type": type(exc).__name__},
        )
        return GuardOutcome(action=updated, deduplicated=False)

    if not isinstance(options_result, Confirmed):
        return _record_pre_booking_stop(
            database_url,
            action.id,
            options_result,
            cart_key=cart_key,
        )

    options_raw = options_result.raw.get("options", []) if isinstance(options_result.raw, dict) else []
    if "UPI" not in [str(opt).upper() for opt in options_raw]:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="failed",
            cart_key=cart_key,
            payment_state="failed",
            needs_human=False,
            failure_reason="UPI is not available for this deal",
            last_response=options_result.raw,
        )
        return GuardOutcome(action=updated, deduplicated=False)

    # Step 3: place UPI booking
    upi_request = BookingRequest(
        restaurant_id=request.restaurant_id,
        date=request.date,
        slot_time=request.slot_time,
        guests=request.guests,
        deal_id=request.deal_id,
        payment_method="UPI",
        cart_key=cart_key,
        amount_inr=request.amount_inr,
    )
    try:
        book_result = await adapter.place_booking(upi_request)
    except Exception as exc:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            cart_key=cart_key,
            payment_state="created",
            needs_human=True,
            failure_reason="Booking response was unclear. Check status before trying again.",
            last_response={"error_type": type(exc).__name__},
        )
        return GuardOutcome(action=updated, deduplicated=False)

    if isinstance(book_result, Unknown):
        raw_dict = dict(book_result.raw) if isinstance(book_result.raw, dict) else {}
        paas_id = raw_dict.get("paasId")
        awaiting_payment = bool(book_result.order_id and paas_id)
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            vendor_order_id=book_result.order_id,
            cart_key=cart_key,
            payment_state=("pending" if awaiting_payment else "created"),
            needs_human=(not awaiting_payment),
            failure_reason=book_result.reason,
            last_response=raw_dict,
        )
    elif isinstance(book_result, Confirmed):
        updated = update_action_outcome(
            database_url,
            action.id,
            status="confirmed",
            vendor_order_id=book_result.order_id,
            cart_key=cart_key,
            payment_state="paid",
            needs_human=False,
            last_response=book_result.raw,
        )
    elif isinstance(book_result, Failed):
        updated = update_action_outcome(
            database_url,
            action.id,
            status="failed",
            cart_key=cart_key,
            payment_state="failed",
            needs_human=False,
            failure_reason=book_result.reason,
            last_response=book_result.raw,
        )
    elif isinstance(book_result, RateLimited):
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            cart_key=cart_key,
            payment_state="created",
            needs_human=True,
            failure_reason=book_result.reason,
            last_response=_rate_limited_raw(book_result),
        )
    else:
        updated = update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            cart_key=cart_key,
            payment_state="created",
            needs_human=True,
            failure_reason="Booking response was unclear. Check status before trying again.",
            last_response={"outcome_type": type(book_result).__name__},
        )

    return GuardOutcome(action=updated, deduplicated=False)


async def _reconcile_paid_action(
    database_url: str,
    adapter: BookingAdapter,
    action: ActionRecord,
    *,
    max_checks: int,
) -> ActionRecord:
    order_id = action.vendor_order_id
    assert order_id is not None
    existing_raw = action.last_response if isinstance(action.last_response, dict) else {}
    paas_id = existing_raw.get("paasId")
    if not paas_id:
        return update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            needs_human=True,
            failure_reason="Missing payment reference for UPI check.",
            last_response=existing_raw,
        )

    pay_result = await adapter.check_payment_status(order_id, str(paas_id))
    next_check_count = action.check_count + 1

    if isinstance(pay_result, Confirmed):
        auto_confirmed = (
            bool(pay_result.raw.get("confirmed"))
            if isinstance(pay_result.raw, dict)
            else False
        )
        if not auto_confirmed:
            try:
                confirm_result = await adapter.finalize_order(order_id, str(paas_id))
            except Exception as exc:
                return update_action_outcome(
                    database_url,
                    action.id,
                    status="unknown",
                    payment_state="paid",
                    check_count=next_check_count,
                    needs_human=True,
                    failure_reason="Payment went through, but final confirmation was unclear. Check the Swiggy app.",
                    last_response=_merge_paas_meta(existing_raw, {"error_type": type(exc).__name__}),
                )
            if not isinstance(confirm_result, Confirmed):
                merged = (
                    _rate_limited_raw(confirm_result, existing_raw)
                    if isinstance(confirm_result, RateLimited)
                    else _merge_paas_meta(existing_raw, getattr(confirm_result, "raw", None))
                )
                reason = getattr(confirm_result, "reason", "Order confirmation unclear after payment")
                return update_action_outcome(
                    database_url,
                    action.id,
                    status="unknown",
                    payment_state="paid",
                    check_count=next_check_count,
                    needs_human=True,
                    failure_reason=reason,
                    last_response=merged,
                )

        booking_result = await adapter.get_booking_status(order_id)
        if isinstance(booking_result, Confirmed):
            return update_action_outcome(
                database_url,
                action.id,
                status="confirmed",
                payment_state="paid",
                check_count=next_check_count,
                needs_human=False,
                last_response=_merge_paas_meta(existing_raw, booking_result.raw),
            )
        if isinstance(booking_result, Failed):
            return update_action_outcome(
                database_url,
                action.id,
                status="failed",
                payment_state="paid",
                check_count=next_check_count,
                needs_human=False,
                failure_reason=booking_result.reason,
                last_response=_merge_paas_meta(existing_raw, booking_result.raw),
            )
        merged = (
            _rate_limited_raw(booking_result, existing_raw)
            if isinstance(booking_result, RateLimited)
            else _merge_paas_meta(existing_raw, getattr(booking_result, "raw", None))
        )
        return update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            payment_state="paid",
            check_count=next_check_count,
            needs_human=(action.needs_human or next_check_count >= max_checks),
            failure_reason=getattr(booking_result, "reason", "Booking status unclear after payment"),
            last_response=merged,
        )

    if isinstance(pay_result, Failed):
        booking_result = await adapter.get_booking_status(order_id)
        if isinstance(booking_result, Failed):
            return update_action_outcome(
                database_url,
                action.id,
                status="failed",
                payment_state="abandoned",
                check_count=next_check_count,
                needs_human=False,
                failure_reason=pay_result.reason,
                last_response=_merge_paas_meta(existing_raw, booking_result.raw),
            )
        merged = _merge_paas_meta(existing_raw, getattr(booking_result, "raw", None))
        return update_action_outcome(
            database_url,
            action.id,
            status="unknown",
            payment_state="pending",
            check_count=next_check_count,
            needs_human=(action.needs_human or next_check_count >= max_checks),
            failure_reason=(
                f"{pay_result.reason}; booking status does not confirm unpaid"
            ),
            last_response=merged,
        )

    merged = (
        _rate_limited_raw(pay_result, existing_raw)
        if isinstance(pay_result, RateLimited)
        else _merge_paas_meta(existing_raw, getattr(pay_result, "raw", None))
    )
    return update_action_outcome(
        database_url,
        action.id,
        status="unknown",
        payment_state="pending",
        check_count=next_check_count,
        needs_human=(action.needs_human or next_check_count >= max_checks),
        failure_reason=pay_result.reason,
        last_response=merged,
    )


async def check_action_status(
    database_url: str,
    adapter: BookingAdapter,
    action_id: UUID,
    *,
    max_checks: int = DEFAULT_MAX_STATUS_CHECKS,
) -> ActionRecord:
    """Read-only reconciliation for free or paid Actions.

    Never calls `place_booking` or `start_cart`. Calls `confirm_order` only
    for paid UPI Actions after `check_payment_status` reports `success` and
    `confirmed=false`.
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
                failure_reason=action.failure_reason or "Missing order ID.",
            )
        return action

    if action.status == "unknown" and action.payment_state == "pending":
        return await _reconcile_paid_action(
            database_url,
            adapter,
            action,
            max_checks=max_checks,
        )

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
