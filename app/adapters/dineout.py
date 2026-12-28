"""Swiggy Dineout MCP adapter conforming to `BookingAdapter` (ADR 0003).

Invariant (T9): Raw vendor write tool names ("book_table", "create_cart",
"confirm_order") exist solely inside this module.
"""

import json
import re
from collections.abc import Awaitable, Callable
from typing import Any

import httpx
from fastmcp import Client
from fastmcp.client.transports import StreamableHttpTransport

from app.adapters.base import (
    AdapterResult,
    BookingRequest,
    Confirmed,
    Failed,
    RateLimited,
    Unknown,
)
from app.config import Settings

ToolCaller = Callable[[str, dict[str, Any]], Awaitable[Any]]

_RETRY_AFTER_RE = re.compile(r"retry[-_\s]?after[\s:=]+(\d+)", re.IGNORECASE)


def _extract_payload(result: Any) -> dict[str, Any]:
    """Normalize FastMCP CallToolResult or plain dict/list/str to a dict."""
    if result is None:
        return {}
    if isinstance(result, dict):
        return result
    if isinstance(result, list):
        return {"items": result}

    structured = getattr(result, "structured_content", None)
    if isinstance(structured, dict) and structured:
        return structured

    data = getattr(result, "data", None)
    if isinstance(data, dict) and data:
        return data
    if isinstance(data, list):
        return {"items": data}

    content = getattr(result, "content", None)
    if isinstance(content, list):
        for block in content:
            text = getattr(block, "text", None)
            if isinstance(text, str) and text.strip():
                try:
                    parsed = json.loads(text)
                    if isinstance(parsed, dict):
                        return parsed
                    if isinstance(parsed, list):
                        return {"items": parsed}
                except json.JSONDecodeError:
                    return {"message": text.strip()}

    if isinstance(result, str) and result.strip():
        try:
            parsed = json.loads(result)
            if isinstance(parsed, dict):
                return parsed
            if isinstance(parsed, list):
                return {"items": parsed}
        except json.JSONDecodeError:
            return {"message": result.strip()}

    return {}


def _extract_order_id(payload: dict[str, Any]) -> str | None:
    for key in ("orderId", "order_id", "bookingId", "booking_id", "id"):
        val = payload.get(key)
        if val is not None and str(val).strip():
            return str(val).strip()
    data = payload.get("data")
    if isinstance(data, dict):
        return _extract_order_id(data)
    return None


def _extract_cart_key(payload: dict[str, Any]) -> str | None:
    for key in ("cartKey", "cart_key", "cartId", "cart_id"):
        val = payload.get(key)
        if val is not None and str(val).strip():
            return str(val).strip()
    data = payload.get("data")
    if isinstance(data, dict):
        return _extract_cart_key(data)
    return None


def _extract_retry_after(exc: BaseException, payload: dict[str, Any] | None = None) -> int | None:
    if isinstance(payload, dict):
        for key in ("retry_after_s", "retryAfter", "retry_after"):
            val = payload.get(key)
            if val is not None:
                try:
                    return max(1, int(val))
                except (TypeError, ValueError):
                    pass

    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None)
    if headers:
        raw = headers.get("Retry-After") or headers.get("retry-after")
        if raw is not None:
            try:
                return max(1, int(raw))
            except (TypeError, ValueError):
                pass

    match = _RETRY_AFTER_RE.search(str(exc))
    if match:
        return max(1, int(match.group(1)))
    return None


def _classify_exception(exc: BaseException, *, is_write: bool) -> AdapterResult:
    text = str(exc).lower()
    response = getattr(exc, "response", None)
    status_code = getattr(response, "status_code", None)
    if status_code is None:
        status_code = getattr(exc, "status_code", None)
    rpc_code = getattr(exc, "code", None)

    if status_code == 429 or rpc_code == -32000 or "429" in text or "-32000" in text or "rate limit" in text:
        return RateLimited(
            retry_after_s=_extract_retry_after(exc),
            reason="Swiggy rate limit reached. Please wait before retrying.",
            raw={"error_type": type(exc).__name__, "status_code": 429},
        )

    if isinstance(exc, (TimeoutError, httpx.TimeoutException)):
        return Unknown(
            reason="Swiggy request timed out. Do not book again until status is checked.",
            order_id=None,
            raw={"error_type": type(exc).__name__},
            error_code="TIMEOUT",
        )

    if status_code == 401 or "401" in text or "unauthorized" in text:
        reason = (
            "Swiggy session expired during booking. Do not retry automatically."
            if is_write
            else "Swiggy session expired. Please log in again."
        )
        return Unknown(
            reason=reason,
            order_id=None,
            raw={"error_type": type(exc).__name__, "status_code": 401},
            error_code="UNAUTHORIZED",
        )

    if status_code is not None and 500 <= int(status_code) < 600:
        return Unknown(
            reason=f"Swiggy returned server error ({status_code}).",
            order_id=None,
            raw={"error_type": type(exc).__name__, "status_code": int(status_code)},
            error_code=f"HTTP_{status_code}",
        )

    return Unknown(
        reason=f"Swiggy call outcome unclear ({type(exc).__name__}).",
        order_id=None,
        raw={"error_type": type(exc).__name__},
        error_code="ADAPTER_ERROR",
    )


def _normalize_error_payload(payload: dict[str, Any], *, is_write: bool) -> AdapterResult | None:
    error_code = payload.get("errorCode") or payload.get("error_code") or payload.get("code")
    message = str(payload.get("error") or payload.get("message") or "").strip()

    if error_code in (-32000, "-32000", 429, "429"):
        return RateLimited(
            retry_after_s=_extract_retry_after(RuntimeError(message), payload),
            reason=message or "Swiggy rate limit reached.",
            raw=payload,
        )

    if payload.get("isError") or payload.get("error"):
        order_id = _extract_order_id(payload)
        if is_write and ("timeout" in message.lower() or order_id is not None):
            return Unknown(
                reason=message or "Swiggy booking outcome unclear.",
                order_id=order_id,
                raw=payload,
                error_code=str(error_code) if error_code is not None else None,
            )
        if not is_write:
            return Unknown(
                reason=message or "Swiggy status response returned an error.",
                order_id=order_id,
                raw=payload,
                error_code=str(error_code) if error_code is not None else None,
            )
        return Failed(
            reason=message or "Swiggy rejected the booking request.",
            raw=payload,
            error_code=str(error_code) if error_code is not None else None,
        )

    return None


def _extract_list(payload: dict[str, Any], *keys: str) -> list[dict[str, Any]]:
    for key in keys:
        val = payload.get(key)
        if isinstance(val, list):
            return [item for item in val if isinstance(item, dict)]
    data = payload.get("data")
    if isinstance(data, dict):
        return _extract_list(data, *keys)
    return []


class DineoutAdapter:
    name = "dineout"

    def __init__(
        self,
        settings: Settings,
        access_token: str,
        *,
        tool_caller: ToolCaller | None = None,
    ) -> None:
        self._url = settings.swiggy_mcp_url
        self._access_token = access_token
        self._tool_caller = tool_caller

    async def _call_tool(self, tool_name: str, arguments: dict[str, Any]) -> Any:
        if self._tool_caller is not None:
            return await self._tool_caller(tool_name, arguments)
        transport = StreamableHttpTransport(
            url=self._url,
            headers={"Authorization": f"Bearer {self._access_token}"},
        )
        async with Client(transport) as client:
            return await client.call_tool(tool_name, arguments)

    async def list_tools(self) -> list[str]:
        transport = StreamableHttpTransport(
            url=self._url,
            headers={"Authorization": f"Bearer {self._access_token}"},
        )
        async with Client(transport) as client:
            tools = await client.list_tools()
            return [tool.name for tool in tools]

    async def search_restaurants(
        self,
        query: str,
        latitude: float,
        longitude: float,
    ) -> list[dict[str, Any]]:
        result = await self._call_tool(
            "search_restaurants_dineout",
            {"query": query, "latitude": latitude, "longitude": longitude},
        )
        payload = _extract_payload(result)
        return _extract_list(payload, "restaurants", "results", "items")

    async def get_restaurant_details(self, restaurant_id: str) -> dict[str, Any]:
        result = await self._call_tool(
            "get_restaurant_details",
            {"restaurantId": restaurant_id},
        )
        payload = _extract_payload(result)
        nested = payload.get("restaurant") or payload.get("data")
        if isinstance(nested, dict):
            return nested
        return payload

    async def get_available_slots(
        self,
        restaurant_id: str,
        date: str,
        guests: int,
    ) -> list[dict[str, Any]]:
        result = await self._call_tool(
            "get_available_slots",
            {"restaurantId": restaurant_id, "date": date, "guests": guests},
        )
        payload = _extract_payload(result)
        return _extract_list(payload, "slots", "availableSlots", "items")

    async def start_cart(self, request: BookingRequest) -> AdapterResult:
        arguments: dict[str, Any] = {
            "restaurantId": request.restaurant_id,
            "date": request.date,
            "time": request.slot_time,
            "guests": request.guests,
        }
        if request.deal_id:
            arguments["dealId"] = request.deal_id
        try:
            raw = await self._call_tool("create_cart", arguments)
        except Exception as exc:
            return _classify_exception(exc, is_write=True)

        payload = _extract_payload(raw)
        err = _normalize_error_payload(payload, is_write=True)
        if err is not None:
            return err
        cart_key = _extract_cart_key(payload)
        if not cart_key:
            return Unknown(
                reason="Swiggy cart creation returned no cartKey.",
                order_id=None,
                raw=payload,
                error_code="MISSING_CART_KEY",
            )
        return Confirmed(order_id=cart_key, raw=payload)

    async def get_payment_options(self, cart_key: str) -> AdapterResult:
        try:
            raw = await self._call_tool("get_payment_options", {"cartKey": cart_key})
        except Exception as exc:
            return _classify_exception(exc, is_write=False)

        payload = _extract_payload(raw)
        err = _normalize_error_payload(payload, is_write=False)
        if err is not None:
            return err

        options = payload.get("options") or payload.get("paymentOptions")
        if isinstance(options, list):
            normalized = [
                str(opt.get("method") or opt.get("type") or opt.get("id") or opt).upper()
                if isinstance(opt, dict)
                else str(opt).upper()
                for opt in options
            ]
            merged = dict(payload)
            merged["options"] = normalized
            return Confirmed(order_id=cart_key, raw=merged)
        return Unknown(
            reason="Swiggy payment options response was unclear.",
            order_id=cart_key,
            raw=payload,
            error_code="MISSING_OPTIONS",
        )

    async def place_booking(self, request: BookingRequest) -> AdapterResult:
        arguments: dict[str, Any] = {
            "restaurantId": request.restaurant_id,
            "date": request.date,
            "time": request.slot_time,
            "guests": request.guests,
            "paymentMethod": request.payment_method,
        }
        if request.deal_id:
            arguments["dealId"] = request.deal_id
        if request.cart_key:
            arguments["cartKey"] = request.cart_key

        try:
            raw = await self._call_tool("book_table", arguments)
        except Exception as exc:
            return _classify_exception(exc, is_write=True)

        payload = _extract_payload(raw)
        err = _normalize_error_payload(payload, is_write=True)
        if err is not None:
            return err

        order_id = _extract_order_id(payload)
        paas_id = payload.get("paasId") or payload.get("paas_id")
        if isinstance(payload.get("data"), dict) and not paas_id:
            paas_id = payload["data"].get("paasId") or payload["data"].get("paas_id")

        status = str(payload.get("status") or "").strip().lower()
        if request.payment_method.upper() == "UPI" or paas_id:
            if not order_id:
                return Unknown(
                    reason="Swiggy UPI booking returned no orderId.",
                    order_id=None,
                    raw=payload,
                    error_code="MISSING_ORDER_ID",
                )
            merged = dict(payload)
            if paas_id:
                merged["paasId"] = str(paas_id)
            return Unknown(
                reason="Awaiting UPI payment confirmation.",
                order_id=order_id,
                raw=merged,
            )

        if status in ("failed", "rejected"):
            return Failed(
                reason=str(payload.get("message") or payload.get("reason") or "Booking rejected."),
                raw=payload,
            )
        if order_id and status in ("", "confirmed", "success", "booked"):
            return Confirmed(order_id=order_id, raw=payload)
        return Unknown(
            reason="Swiggy booking response was unclear. Check status before retrying.",
            order_id=order_id,
            raw=payload,
            error_code="AMBIGUOUS_RESPONSE",
        )

    async def check_payment_status(self, order_id: str, paas_id: str) -> AdapterResult:
        try:
            raw = await self._call_tool(
                "check_payment_status",
                {"orderId": order_id, "paasId": paas_id},
            )
        except Exception as exc:
            return _classify_exception(exc, is_write=False)

        payload = _extract_payload(raw)
        err = _normalize_error_payload(payload, is_write=False)
        if err is not None:
            return err

        state = str(payload.get("status") or payload.get("paymentStatus") or "").strip().lower()
        if state in ("success", "paid", "completed"):
            return Confirmed(order_id=order_id, raw=payload)
        if state in ("failed", "cancelled", "canceled", "refund-initiated", "cart_changed"):
            return Failed(
                reason=f"UPI payment {state}.",
                raw=payload,
                error_code=state.upper().replace("-", "_"),
            )
        return Unknown(
            reason=f"UPI payment status is {state or 'pending'}.",
            order_id=order_id,
            raw=payload,
        )

    async def finalize_order(self, order_id: str, paas_id: str) -> AdapterResult:
        try:
            raw = await self._call_tool(
                "confirm_order",
                {"orderId": order_id, "paasId": paas_id},
            )
        except Exception as exc:
            return _classify_exception(exc, is_write=True)

        payload = _extract_payload(raw)
        err = _normalize_error_payload(payload, is_write=True)
        if err is not None:
            return err

        status = str(payload.get("status") or "").strip().lower()
        if status in ("", "confirmed", "success"):
            return Confirmed(order_id=order_id, raw=payload)
        return Unknown(
            reason="Swiggy order confirmation response was unclear.",
            order_id=order_id,
            raw=payload,
            error_code="AMBIGUOUS_CONFIRM",
        )

    async def get_booking_status(self, order_id: str) -> AdapterResult:
        try:
            raw = await self._call_tool("get_booking_status", {"orderId": order_id})
        except Exception as exc:
            return _classify_exception(exc, is_write=False)

        payload = _extract_payload(raw)
        err = _normalize_error_payload(payload, is_write=False)
        if err is not None:
            return err

        status = str(payload.get("status") or "").strip().lower()
        if status in ("confirmed", "completed", "success", "booked"):
            return Confirmed(order_id=order_id, raw=payload)
        if status in ("cancelled", "canceled", "failed", "unpaid", "abandoned"):
            return Failed(
                reason=f"Swiggy reports booking status: {status}.",
                raw=payload,
                error_code=status.upper(),
            )
        return Unknown(
            reason=f"Swiggy booking status is unclear: {status or 'missing'}.",
            order_id=order_id,
            raw=payload,
        )
