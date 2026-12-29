"""In-process fault-injecting StubAdapter for offline dev and proof tests."""

from typing import Any, Literal
from uuid import uuid4

from app.adapters.base import (
    AdapterResult,
    BookingRequest,
    Confirmed,
    Failed,
    RateLimited,
    Unknown,
)

FaultMode = Literal[
    "normal",
    "timeout_no_order",
    "timeout_with_order",
    "error_failed",
    "error_unknown",
    "cancelled",
    "rate_limited",
]

VALID_FAULT_MODES: tuple[str, ...] = (
    "normal",
    "timeout_no_order",
    "timeout_with_order",
    "error_failed",
    "error_unknown",
    "cancelled",
    "rate_limited",
)

VALID_PAYMENT_STATUSES: tuple[str, ...] = (
    "pending",
    "success",
    "failed",
    "cancelled",
    "refund-initiated",
    "cart_changed",
    "unknown",
)

DEMO_RESTAURANTS: list[dict[str, Any]] = [
    {
        "id": "rest-truffles",
        "name": "Truffles Indiranagar",
        "area": "Indiranagar",
        "cuisine": "Burgers & Cafe",
        "rating": 4.5,
        "cost_for_two": 1200,
    },
    {
        "id": "rest-toit",
        "name": "Toit Brewpub",
        "area": "Indiranagar",
        "cuisine": "Continental & Brewpub",
        "rating": 4.6,
        "cost_for_two": 2000,
    },
    {
        "id": "rest-araku",
        "name": "Araku Coffee",
        "area": "Indiranagar",
        "cuisine": "Cafe & Brunch",
        "rating": 4.4,
        "cost_for_two": 1400,
    },
]


class StubAdapter:
    name: str = "stub"

    def __init__(self, default_fault: FaultMode = "normal") -> None:
        self._validate_fault(default_fault)
        self._default_fault: FaultMode = default_fault
        self._restaurant_faults: dict[str, FaultMode] = {}
        self._payment_options: list[str] = ["UPI", "CARD"]
        self._payment_options_fault: FaultMode = "normal"
        self._payment_fault: FaultMode = "normal"
        self._confirm_fault: FaultMode = "normal"
        self.calls: list[dict[str, Any]] = []
        self.bookings: dict[str, dict[str, Any]] = {}
        self.carts: dict[str, dict[str, Any]] = {}
        self.payments: dict[str, dict[str, Any]] = {}

    @staticmethod
    def _validate_fault(mode: str) -> None:
        if mode not in VALID_FAULT_MODES:
            raise ValueError(f"Unknown fault mode {mode!r}; expected one of {VALID_FAULT_MODES}")

    def set_fault(self, mode: FaultMode, restaurant_id: str | None = None) -> None:
        self._validate_fault(mode)
        if restaurant_id is None:
            self._default_fault = mode
        else:
            self._restaurant_faults[restaurant_id] = mode

    def clear_faults(self) -> None:
        self._default_fault = "normal"
        self._restaurant_faults.clear()
        self._payment_options_fault = "normal"
        self._payment_fault = "normal"
        self._confirm_fault = "normal"

    def set_payment_options(self, options: list[str]) -> None:
        self._payment_options = list(options)

    def set_payment_options_fault(self, mode: FaultMode) -> None:
        self._validate_fault(mode)
        self._payment_options_fault = mode

    def set_payment_fault(self, mode: FaultMode) -> None:
        self._validate_fault(mode)
        self._payment_fault = mode

    def set_confirm_fault(self, mode: FaultMode) -> None:
        self._validate_fault(mode)
        self._confirm_fault = mode

    def set_payment_status(
        self,
        order_id: str,
        status: str,
        *,
        auto_confirmed: bool = False,
    ) -> None:
        if status not in VALID_PAYMENT_STATUSES:
            raise ValueError(
                f"Unknown payment status {status!r}; expected one of {VALID_PAYMENT_STATUSES}"
            )
        if order_id not in self.payments:
            raise KeyError(f"Unknown stub payment order_id: {order_id}")
        self.payments[order_id]["status"] = status
        self.payments[order_id]["auto_confirmed"] = auto_confirmed
        if status == "success" and auto_confirmed and order_id in self.bookings:
            if self.bookings[order_id]["status"] != "cancelled":
                self.bookings[order_id]["status"] = "confirmed"

    def set_booking_status(self, order_id: str, status: str) -> None:
        if order_id not in self.bookings:
            raise KeyError(f"Unknown stub order_id: {order_id}")
        self.bookings[order_id]["status"] = status

    def count_calls(self, method: str) -> int:
        return sum(1 for call in self.calls if call["method"] == method)

    def _fault_for(self, restaurant_id: str | None = None) -> FaultMode:
        if restaurant_id and restaurant_id in self._restaurant_faults:
            return self._restaurant_faults[restaurant_id]
        return self._default_fault

    def _record(self, method: str, payload: dict[str, Any]) -> None:
        self.calls.append({"method": method, "payload": payload})

    async def search_restaurants(
        self,
        query: str,
        latitude: float,
        longitude: float,
    ) -> list[dict[str, Any]]:
        self._record(
            "search_restaurants",
            {"query": query, "latitude": latitude, "longitude": longitude},
        )
        needle = query.strip().lower()
        if not needle:
            return list(DEMO_RESTAURANTS)
        matches = [
            r
            for r in DEMO_RESTAURANTS
            if needle in r["name"].lower()
            or needle in r["area"].lower()
            or needle in r["cuisine"].lower()
        ]
        return matches or list(DEMO_RESTAURANTS)

    async def get_restaurant_details(self, restaurant_id: str) -> dict[str, Any]:
        self._record("get_restaurant_details", {"restaurant_id": restaurant_id})
        for r in DEMO_RESTAURANTS:
            if r["id"] == restaurant_id:
                return dict(r)
        return {
            "id": restaurant_id,
            "name": restaurant_id,
            "area": "Unknown",
            "cuisine": "Dining",
            "rating": 4.2,
            "cost_for_two": 1500,
        }

    async def get_available_slots(
        self,
        restaurant_id: str,
        date: str,
        guests: int,
    ) -> list[dict[str, Any]]:
        self._record(
            "get_available_slots",
            {"restaurant_id": restaurant_id, "date": date, "guests": guests},
        )
        return [
            {"time": "19:30", "deal_id": "", "label": "Free table"},
            {"time": "20:00", "deal_id": "", "label": "Free table"},
            {"time": "20:30", "deal_id": "", "label": "Free table"},
            {"time": "21:00", "deal_id": "prebook-200", "label": "₹200 prebook UPI", "amount_inr": 200},
        ]

    async def start_cart(self, request: BookingRequest) -> AdapterResult:
        self._record(
            "start_cart",
            {
                "restaurant_id": request.restaurant_id,
                "date": request.date,
                "slot_time": request.slot_time,
                "guests": request.guests,
                "deal_id": request.deal_id,
            },
        )
        fault = self._fault_for(request.restaurant_id)
        if fault == "error_failed":
            return Failed(reason="Stub rejected cart creation", error_code="CART_REJECTED")
        if fault == "rate_limited":
            return RateLimited(retry_after_s=10, reason="Stub rate limited cart")
        if fault in ("timeout_no_order", "timeout_with_order", "error_unknown"):
            return Unknown(reason="Stub cart creation timed out", error_code="TIMEOUT")

        cart_key = f"stub-cart-{uuid4().hex[:8]}"
        self.carts[cart_key] = {
            "cart_key": cart_key,
            "restaurant_id": request.restaurant_id,
            "date": request.date,
            "slot_time": request.slot_time,
            "guests": request.guests,
            "deal_id": request.deal_id,
            "amount_inr": request.amount_inr,
        }
        return Confirmed(order_id=cart_key, raw={"cartKey": cart_key})

    async def get_payment_options(self, cart_key: str) -> AdapterResult:
        self._record("get_payment_options", {"cart_key": cart_key})
        fault = self._payment_options_fault
        if fault == "error_failed":
            return Failed(
                reason="Payment options rejected by provider",
                error_code="PAYMENT_OPTIONS_FAILED",
            )
        if fault == "rate_limited":
            return RateLimited(retry_after_s=10, reason="Stub rate limited payment options")
        if fault in ("timeout_no_order", "timeout_with_order", "error_unknown"):
            return Unknown(
                reason="Stub payment options timed out",
                error_code="TIMEOUT",
            )
        if cart_key not in self.carts:
            return Failed(reason="Cart not found", error_code="CART_NOT_FOUND")
        return Confirmed(
            order_id=cart_key,
            raw={"cartKey": cart_key, "options": list(self._payment_options)},
        )

    async def place_booking(self, request: BookingRequest) -> AdapterResult:
        self._record(
            "place_booking",
            {
                "restaurant_id": request.restaurant_id,
                "date": request.date,
                "slot_time": request.slot_time,
                "guests": request.guests,
                "deal_id": request.deal_id,
                "payment_method": request.payment_method,
                "cart_key": request.cart_key,
            },
        )
        fault = self._fault_for(request.restaurant_id)
        if fault == "rate_limited":
            return RateLimited(retry_after_s=10, reason="Stub gateway rate limited (429)")
        if fault == "error_failed":
            return Failed(
                reason="Slot unavailable or rejected by provider",
                error_code="SLOT_UNAVAILABLE",
                raw={"stub_fault": fault},
            )
        if fault == "error_unknown":
            return Unknown(
                reason="Upstream 500 error while booking",
                order_id=None,
                error_code="UPSTREAM_5XX",
                raw={"stub_fault": fault},
            )
        if fault == "timeout_no_order":
            return Unknown(
                reason="Response dropped before an order ID was returned.",
                order_id=None,
                error_code="TIMEOUT_NO_ORDER",
                raw={"stub_fault": fault},
            )

        order_id = f"stub-ord-{uuid4().hex[:8]}"
        is_upi = request.payment_method.upper() == "UPI"
        if is_upi:
            paas_id = f"stub-paas-{uuid4().hex[:8]}"
            booking_status = "cancelled" if fault == "cancelled" else "pending_payment"
            self.bookings[order_id] = {
                "order_id": order_id,
                "restaurant_id": request.restaurant_id,
                "date": request.date,
                "slot_time": request.slot_time,
                "guests": request.guests,
                "deal_id": request.deal_id,
                "cart_key": request.cart_key,
                "status": booking_status,
            }
            self.payments[order_id] = {
                "order_id": order_id,
                "paas_id": paas_id,
                "status": "pending",
                "auto_confirmed": False,
            }
            return Unknown(
                reason="Awaiting UPI payment confirmation",
                order_id=order_id,
                error_code="PENDING_PAYMENT",
                raw={
                    "orderId": order_id,
                    "paasId": paas_id,
                    "pollingIntervalInMs": 10000,
                    "maxTimeToPollForInMs": 600000,
                    "status": "PENDING_PAYMENT",
                },
            )

        booking_status = "cancelled" if fault == "cancelled" else "confirmed"
        self.bookings[order_id] = {
            "order_id": order_id,
            "restaurant_id": request.restaurant_id,
            "date": request.date,
            "slot_time": request.slot_time,
            "guests": request.guests,
            "deal_id": request.deal_id,
            "status": booking_status,
        }

        if fault == "timeout_with_order":
            return Unknown(
                reason="Response dropped after the order was created.",
                order_id=order_id,
                error_code="TIMEOUT_WITH_ORDER",
                raw={"orderId": order_id, "stub_fault": fault},
            )

        return Confirmed(
            order_id=order_id,
            raw={"orderId": order_id, "status": booking_status},
        )

    async def check_payment_status(self, order_id: str, paas_id: str) -> AdapterResult:
        self._record(
            "check_payment_status",
            {"order_id": order_id, "paas_id": paas_id},
        )
        fault = self._payment_fault
        if fault == "rate_limited":
            return RateLimited(retry_after_s=10, reason="Stub rate limited payment status")
        if fault in ("timeout_no_order", "timeout_with_order", "error_unknown"):
            return Unknown(
                reason="Stub payment status timed out",
                order_id=order_id,
                error_code="TIMEOUT",
                raw={"orderId": order_id, "paasId": paas_id},
            )
        if fault == "error_failed":
            return Failed(
                reason="Payment failed",
                error_code="PAYMENT_FAILED",
                raw={"orderId": order_id, "paasId": paas_id, "paymentStatus": "failed"},
            )

        payment = self.payments.get(order_id)
        if payment is None or payment["paas_id"] != paas_id:
            return Unknown(
                reason="Payment record not found in stub",
                order_id=order_id,
                error_code="PAYMENT_NOT_FOUND",
                raw={"orderId": order_id, "paasId": paas_id},
            )

        status = payment["status"]
        if status == "success":
            return Confirmed(
                order_id=order_id,
                raw={
                    "orderId": order_id,
                    "paasId": paas_id,
                    "paymentStatus": "success",
                    "confirmed": bool(payment["auto_confirmed"]),
                },
            )
        if status in ("failed", "cancelled", "refund-initiated", "cart_changed"):
            return Failed(
                reason=f"Payment {status}",
                error_code=status.upper().replace("-", "_"),
                raw={
                    "orderId": order_id,
                    "paasId": paas_id,
                    "paymentStatus": status,
                },
            )
        return Unknown(
            reason=f"Payment {status}",
            order_id=order_id,
            raw={
                "orderId": order_id,
                "paasId": paas_id,
                "paymentStatus": status,
            },
        )

    async def finalize_order(self, order_id: str, paas_id: str) -> AdapterResult:
        self._record(
            "finalize_order",
            {"order_id": order_id, "paas_id": paas_id},
        )
        fault = self._confirm_fault
        if fault == "rate_limited":
            return RateLimited(retry_after_s=10, reason="Stub rate limited confirm order")
        if fault in ("timeout_no_order", "timeout_with_order", "error_unknown"):
            return Unknown(
                reason="Stub confirm order timed out",
                order_id=order_id,
                error_code="CONFIRM_TIMEOUT",
                raw={"orderId": order_id, "paasId": paas_id},
            )
        if fault == "error_failed":
            return Failed(
                reason="Stub rejected confirm order",
                error_code="CONFIRM_REJECTED",
                raw={"orderId": order_id, "paasId": paas_id},
            )

        payment = self.payments.get(order_id)
        if payment is None or payment["paas_id"] != paas_id:
            return Unknown(
                reason="Payment record not found in stub for confirm",
                order_id=order_id,
                error_code="PAYMENT_NOT_FOUND",
                raw={"orderId": order_id, "paasId": paas_id},
            )

        booking = self.bookings.get(order_id)
        if booking is not None and booking["status"] != "cancelled":
            booking["status"] = "confirmed"
        payment["auto_confirmed"] = True
        return Confirmed(
            order_id=order_id,
            raw={"orderId": order_id, "paasId": paas_id, "confirmed": True},
        )

    async def get_booking_status(self, order_id: str) -> AdapterResult:
        self._record("get_booking_status", {"order_id": order_id})
        booking = self.bookings.get(order_id)
        if booking is None:
            return Unknown(
                reason="Order ID not found in stub",
                order_id=order_id,
                error_code="NOT_FOUND",
            )

        status = booking["status"]
        if status in ("confirmed", "completed"):
            return Confirmed(order_id=order_id, raw={"orderId": order_id, "status": status})
        if status == "cancelled":
            return Failed(
                reason="Booking was cancelled by the restaurant.",
                error_code="CANCELLED",
                raw={"orderId": order_id, "status": status},
            )
        return Unknown(
            reason=f"Ambiguous booking status: {status}",
            order_id=order_id,
            raw={"orderId": order_id, "status": status},
        )
