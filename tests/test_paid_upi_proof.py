"""Phase 4 Proof Tests (T5-T7 + edge cases) against real Postgres + StubAdapter.

Isolation rule: Every test uses a unique `user_id` (`test-upi-<uuid>`).
Tests never TRUNCATE or DELETE from `actions`.
"""

import asyncio
from uuid import uuid4

from app.adapters.base import BookingRequest
from app.adapters.stub import StubAdapter
from app.config import load_settings
from app.db import get_action
from app.guard import book_free, book_paid, check_action_status


def _db_url() -> str:
    return load_settings().database_url


def _test_user() -> str:
    return f"test-upi-{uuid4().hex[:12]}"


def _paid_request(
    restaurant_id: str = "rest-truffles",
    deal_id: str = "prebook-200",
    amount_inr: int = 200,
) -> BookingRequest:
    return BookingRequest(
        restaurant_id=restaurant_id,
        date="2026-12-28",
        slot_time="21:00",
        guests=2,
        deal_id=deal_id,
        amount_inr=amount_inr,
    )


def test_t5_free_skips_cart_and_paid_never_confirms_before_paid() -> None:
    db_url = _db_url()

    # Free booking skips cart, payment options, payment status, and confirm_order.
    free_adapter = StubAdapter()
    free_req = BookingRequest(
        restaurant_id="rest-truffles",
        date="2026-12-28",
        slot_time="19:30",
        guests=2,
    )
    free_out = asyncio.run(
        book_free(db_url, free_adapter, user_id=_test_user(), request=free_req)
    )
    assert free_out.action.status == "confirmed"
    assert free_out.action.payment_state == "not_needed"
    assert free_adapter.count_calls("start_cart") == 0
    assert free_adapter.count_calls("get_payment_options") == 0
    assert free_adapter.count_calls("check_payment_status") == 0
    assert free_adapter.count_calls("finalize_order") == 0

    # Paid UPI booking creates one cart, saves paasId, pauses at unknown/pending.
    paid_adapter = StubAdapter()
    paid_user = _test_user()
    paid_req = _paid_request()
    paid_out = asyncio.run(
        book_paid(db_url, paid_adapter, user_id=paid_user, request=paid_req)
    )
    assert paid_out.deduplicated is False
    assert paid_out.action.status == "unknown"
    assert paid_out.action.payment_state == "pending"
    assert paid_out.action.cart_key is not None
    assert paid_out.action.vendor_order_id is not None
    assert paid_out.action.needs_human is False
    assert isinstance(paid_out.action.last_response, dict)
    assert paid_out.action.last_response.get("paasId")
    assert paid_adapter.count_calls("start_cart") == 1
    assert paid_adapter.count_calls("get_payment_options") == 1
    assert paid_adapter.count_calls("place_booking") == 1
    assert paid_adapter.count_calls("finalize_order") == 0

    # Duplicate tap on awaiting-payment intent makes zero new calls.
    dup = asyncio.run(
        book_paid(db_url, paid_adapter, user_id=paid_user, request=paid_req)
    )
    assert dup.deduplicated is True
    assert dup.action.id == paid_out.action.id
    assert paid_adapter.count_calls("start_cart") == 1
    assert paid_adapter.count_calls("place_booking") == 1

    # While payment is still pending, check_action_status never calls confirm_order.
    still_pending = asyncio.run(
        check_action_status(db_url, paid_adapter, paid_out.action.id)
    )
    assert still_pending.status == "unknown"
    assert still_pending.payment_state == "pending"
    assert paid_adapter.count_calls("finalize_order") == 0

    # Once payment succeeds with auto_confirmed=False, confirm_order runs once.
    order_id = paid_out.action.vendor_order_id
    paid_adapter.set_payment_status(order_id, "success", auto_confirmed=False)
    settled = asyncio.run(
        check_action_status(db_url, paid_adapter, paid_out.action.id)
    )
    assert settled.status == "confirmed"
    assert settled.payment_state == "paid"
    assert settled.needs_human is False
    assert paid_adapter.count_calls("finalize_order") == 1
    assert paid_adapter.count_calls("get_booking_status") == 1


def test_t5_auto_confirmed_payment_skips_confirm_order() -> None:
    db_url = _db_url()
    adapter = StubAdapter()
    out = asyncio.run(
        book_paid(db_url, adapter, user_id=_test_user(), request=_paid_request())
    )
    assert out.action.vendor_order_id is not None

    adapter.set_payment_status(
        out.action.vendor_order_id,
        "success",
        auto_confirmed=True,
    )
    settled = asyncio.run(check_action_status(db_url, adapter, out.action.id))
    assert settled.status == "confirmed"
    assert settled.payment_state == "paid"
    assert adapter.count_calls("finalize_order") == 0
    assert adapter.count_calls("get_booking_status") == 1


def test_t5_confirm_order_timeout_preserves_paid_and_never_retries() -> None:
    db_url = _db_url()
    adapter = StubAdapter()
    out = asyncio.run(
        book_paid(db_url, adapter, user_id=_test_user(), request=_paid_request())
    )
    assert out.action.vendor_order_id is not None

    adapter.set_payment_status(
        out.action.vendor_order_id,
        "success",
        auto_confirmed=False,
    )
    adapter.set_confirm_fault("timeout_no_order")
    result = asyncio.run(check_action_status(db_url, adapter, out.action.id))
    assert result.status == "unknown"
    assert result.payment_state == "paid"
    assert result.needs_human is True
    assert adapter.count_calls("finalize_order") == 1

    # Subsequent check must NOT retry confirm_order (payment_state is already 'paid').
    reloaded = asyncio.run(check_action_status(db_url, adapter, out.action.id))
    assert reloaded.status == "unknown"
    assert reloaded.payment_state == "paid"
    assert adapter.count_calls("finalize_order") == 1


def test_t6_abandoned_payment_fails_only_when_booking_status_agrees() -> None:
    db_url = _db_url()

    # Case 1: payment failed, but booking status is ambiguous (pending_payment) -> stay unknown.
    a1 = StubAdapter()
    o1 = asyncio.run(book_paid(db_url, a1, user_id=_test_user(), request=_paid_request()))
    assert o1.action.vendor_order_id is not None
    a1.set_payment_status(o1.action.vendor_order_id, "failed")
    r1 = asyncio.run(check_action_status(db_url, a1, o1.action.id))
    assert r1.status == "unknown"
    assert r1.payment_state == "pending"

    # Case 2: payment cancelled and booking status agrees cancelled -> failed + abandoned.
    a2 = StubAdapter()
    o2 = asyncio.run(book_paid(db_url, a2, user_id=_test_user(), request=_paid_request()))
    assert o2.action.vendor_order_id is not None
    a2.set_payment_status(o2.action.vendor_order_id, "cancelled")
    a2.set_booking_status(o2.action.vendor_order_id, "cancelled")
    r2 = asyncio.run(check_action_status(db_url, a2, o2.action.id))
    assert r2.status == "failed"
    assert r2.payment_state == "abandoned"
    assert r2.needs_human is False


def test_t7_confirmed_action_becomes_failed_when_cancelled_upstream() -> None:
    db_url = _db_url()
    adapter = StubAdapter()
    out = asyncio.run(
        book_paid(db_url, adapter, user_id=_test_user(), request=_paid_request())
    )
    assert out.action.vendor_order_id is not None

    adapter.set_payment_status(
        out.action.vendor_order_id,
        "success",
        auto_confirmed=False,
    )
    confirmed = asyncio.run(check_action_status(db_url, adapter, out.action.id))
    assert confirmed.status == "confirmed"

    adapter.set_booking_status(out.action.vendor_order_id, "cancelled")
    after_cancel = asyncio.run(check_action_status(db_url, adapter, out.action.id))
    assert after_cancel.status == "failed"
    reloaded = get_action(db_url, out.action.id)
    assert reloaded is not None
    assert reloaded.status == "failed"


def test_pre_booking_cart_and_upi_failures() -> None:
    db_url = _db_url()

    # Cart Failed allows a fresh retry later.
    a_fail = StubAdapter(default_fault="error_failed")
    user_fail = _test_user()
    req = _paid_request()
    first = asyncio.run(book_paid(db_url, a_fail, user_id=user_fail, request=req))
    assert first.action.status == "failed"
    assert first.action.payment_state == "failed"
    assert a_fail.count_calls("place_booking") == 0

    a_fail.clear_faults()
    retry = asyncio.run(book_paid(db_url, a_fail, user_id=user_fail, request=req))
    assert retry.deduplicated is False
    assert retry.action.status == "unknown"
    assert retry.action.payment_state == "pending"

    # Cart Unknown blocks retry and never calls place_booking.
    a_unk = StubAdapter(default_fault="timeout_no_order")
    user_unk = _test_user()
    unk = asyncio.run(book_paid(db_url, a_unk, user_id=user_unk, request=req))
    assert unk.action.status == "unknown"
    assert unk.action.payment_state == "created"
    assert unk.action.needs_human is True
    assert a_unk.count_calls("place_booking") == 0

    # Missing UPI fails cleanly before place_booking.
    a_no_upi = StubAdapter()
    a_no_upi.set_payment_options(["CARD"])
    no_upi = asyncio.run(
        book_paid(db_url, a_no_upi, user_id=_test_user(), request=req)
    )
    assert no_upi.action.status == "failed"
    assert no_upi.action.payment_state == "failed"
    assert a_no_upi.count_calls("place_booking") == 0
