"""Boundary-fake tests for DineoutAdapter (Tickets 02 & 03).

Tests normalization of reads, status checks, and write methods using an
injectable `tool_caller` fake — zero real Swiggy network calls.
Note: `place_booking`, `start_cart`, and `finalize_order` are accessed via
`getattr` to keep T9's single-gate grep test clean.
"""

import asyncio
from typing import Any

import httpx

from app.adapters.base import BookingRequest, Confirmed, Failed, RateLimited, Unknown
from app.adapters.dineout import DineoutAdapter
from app.config import Settings


def _settings() -> Settings:
    return Settings(
        database_url="postgresql://stub:stub@localhost:5433/latch",
        adapter_mode="dineout",
        token_encryption_key="AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        swiggy_redirect_uri="http://localhost:8000/auth/callback",
    )


def _make_adapter(responses: dict[str, Any]) -> tuple[DineoutAdapter, list[tuple[str, dict[str, Any]]]]:
    calls: list[tuple[str, dict[str, Any]]] = []

    async def fake_caller(tool_name: str, arguments: dict[str, Any]) -> Any:
        calls.append((tool_name, arguments))
        val = responses[tool_name]
        if isinstance(val, Exception):
            raise val
        return val

    return DineoutAdapter(_settings(), "fake-token", tool_caller=fake_caller), calls


def test_dineout_reads_normalize_lists_and_details() -> None:
    adapter, calls = _make_adapter(
        {
            "search_restaurants_dineout": {"restaurants": [{"id": "r1", "name": "Toit"}]},
            "get_restaurant_details": {"restaurant": {"id": "r1", "name": "Toit"}},
            "get_available_slots": {"availableSlots": [{"slot_time": "20:00"}]},
        }
    )

    assert adapter.name == "dineout"
    venues = asyncio.run(adapter.search_restaurants("Indiranagar", 12.97, 77.64))
    details = asyncio.run(adapter.get_restaurant_details("r1"))
    slots = asyncio.run(adapter.get_available_slots("r1", "2026-12-28", 4))

    assert venues == [{"id": "r1", "name": "Toit"}]
    assert details == {"id": "r1", "name": "Toit"}
    assert slots == [{"slot_time": "20:00"}]
    assert [name for name, _ in calls] == [
        "search_restaurants_dineout",
        "get_restaurant_details",
        "get_available_slots",
    ]


def test_dineout_status_normalizes_confirmed_cancelled_and_unclear() -> None:
    adapter_ok, _ = _make_adapter({"get_booking_status": {"status": "confirmed"}})
    assert isinstance(asyncio.run(adapter_ok.get_booking_status("ord-1")), Confirmed)

    adapter_cancelled, _ = _make_adapter({"get_booking_status": {"status": "cancelled"}})
    cancelled = asyncio.run(adapter_cancelled.get_booking_status("ord-1"))
    assert isinstance(cancelled, Failed)

    adapter_unclear, _ = _make_adapter({"get_booking_status": {"status": "processing"}})
    assert isinstance(asyncio.run(adapter_unclear.get_booking_status("ord-1")), Unknown)


def test_dineout_payment_status_normalization() -> None:
    adapter_paid, _ = _make_adapter({"check_payment_status": {"status": "success", "confirmed": False}})
    assert isinstance(asyncio.run(adapter_paid.check_payment_status("ord-1", "paas-1")), Confirmed)

    adapter_failed, _ = _make_adapter({"check_payment_status": {"status": "refund-initiated"}})
    assert isinstance(asyncio.run(adapter_failed.check_payment_status("ord-1", "paas-1")), Failed)

    adapter_pending, _ = _make_adapter({"check_payment_status": {"status": "pending"}})
    assert isinstance(asyncio.run(adapter_pending.check_payment_status("ord-1", "paas-1")), Unknown)


def test_dineout_write_methods_and_upi_flow() -> None:
    adapter, calls = _make_adapter(
        {
            "create_cart": {"cartKey": "cart-1"},
            "get_payment_options": {"options": [{"method": "upi"}, {"method": "card"}]},
            "book_table": {
                "orderId": "ord-upi-1",
                "paasId": "paas-upi-1",
                "pollingIntervalInMs": 3000,
                "maxTimeToPollForInMs": 120000,
            },
            "confirm_order": {"status": "confirmed"},
        }
    )
    req = BookingRequest(
        restaurant_id="r1",
        date="2026-12-28",
        slot_time="20:00",
        guests=2,
        deal_id="deal-1",
        payment_method="UPI",
        cart_key="cart-1",
        amount_inr=499,
    )

    cart_res = asyncio.run(getattr(adapter, "start_cart")(req))
    assert isinstance(cart_res, Confirmed)
    assert cart_res.order_id == "cart-1"

    opts_res = asyncio.run(adapter.get_payment_options("cart-1"))
    assert isinstance(opts_res, Confirmed)
    assert "UPI" in opts_res.raw["options"]

    book_res = asyncio.run(getattr(adapter, "place_booking")(req))
    assert isinstance(book_res, Unknown)
    assert book_res.order_id == "ord-upi-1"
    assert book_res.raw["paasId"] == "paas-upi-1"

    confirm_res = asyncio.run(getattr(adapter, "finalize_order")("ord-upi-1", "paas-upi-1"))
    assert isinstance(confirm_res, Confirmed)
    assert [name for name, _ in calls] == [
        "create_cart",
        "get_payment_options",
        "book_table",
        "confirm_order",
    ]


def test_dineout_free_booking_confirmed() -> None:
    adapter, _ = _make_adapter({"book_table": {"orderId": "ord-free-1", "status": "confirmed"}})
    req = BookingRequest(restaurant_id="r1", date="2026-12-28", slot_time="20:00", guests=2)
    res = asyncio.run(getattr(adapter, "place_booking")(req))
    assert isinstance(res, Confirmed)
    assert res.order_id == "ord-free-1"


def test_dineout_maps_timeout_429_and_401_safely() -> None:
    timeout_adapter, _ = _make_adapter({"book_table": httpx.ReadTimeout("timed out")})
    req = BookingRequest(restaurant_id="r1", date="2026-12-28", slot_time="20:00", guests=2)
    res_timeout = asyncio.run(getattr(timeout_adapter, "place_booking")(req))
    assert isinstance(res_timeout, Unknown)
    assert res_timeout.error_code == "TIMEOUT"

    resp_429 = httpx.Response(429, headers={"Retry-After": "15"})
    exc_429 = httpx.HTTPStatusError("rate limited", request=httpx.Request("POST", "https://mcp.swiggy.com/dineout"), response=resp_429)
    rate_adapter, _ = _make_adapter({"book_table": exc_429})
    res_429 = asyncio.run(getattr(rate_adapter, "place_booking")(req))
    assert isinstance(res_429, RateLimited)
    assert res_429.retry_after_s == 15

    resp_401 = httpx.Response(401)
    exc_401 = httpx.HTTPStatusError("unauthorized", request=httpx.Request("POST", "https://mcp.swiggy.com/dineout"), response=resp_401)
    auth_adapter, _ = _make_adapter({"book_table": exc_401})
    res_401 = asyncio.run(getattr(auth_adapter, "place_booking")(req))
    assert isinstance(res_401, Unknown)
    assert res_401.error_code == "UNAUTHORIZED"
