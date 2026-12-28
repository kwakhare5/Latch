"""Provider-neutral BookingAdapter contract and normalized outcomes (ADR 0003)."""

from dataclasses import dataclass, field
from typing import Any, Protocol


@dataclass(frozen=True)
class BookingRequest:
    restaurant_id: str
    date: str
    slot_time: str
    guests: int
    deal_id: str = ""
    payment_method: str = "FREE"
    cart_key: str | None = None
    amount_inr: int | None = None


@dataclass(frozen=True)
class Confirmed:
    order_id: str
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Failed:
    reason: str
    raw: dict[str, Any] = field(default_factory=dict)
    error_code: str | None = None


@dataclass(frozen=True)
class Unknown:
    reason: str
    order_id: str | None = None
    raw: dict[str, Any] = field(default_factory=dict)
    error_code: str | None = None


@dataclass(frozen=True)
class RateLimited:
    retry_after_s: int | None = None
    reason: str = "Rate limited"
    raw: dict[str, Any] = field(default_factory=dict)


AdapterResult = Confirmed | Failed | Unknown | RateLimited


class BookingAdapter(Protocol):
    name: str

    async def search_restaurants(
        self,
        query: str,
        latitude: float,
        longitude: float,
    ) -> list[dict[str, Any]]: ...

    async def get_restaurant_details(self, restaurant_id: str) -> dict[str, Any]: ...

    async def get_available_slots(
        self,
        restaurant_id: str,
        date: str,
        guests: int,
    ) -> list[dict[str, Any]]: ...

    async def start_cart(self, request: BookingRequest) -> AdapterResult: ...

    async def get_payment_options(self, cart_key: str) -> AdapterResult: ...

    async def place_booking(self, request: BookingRequest) -> AdapterResult: ...

    async def check_payment_status(self, order_id: str, paas_id: str) -> AdapterResult: ...

    async def finalize_order(self, order_id: str, paas_id: str) -> AdapterResult: ...

    async def get_booking_status(self, order_id: str) -> AdapterResult: ...
