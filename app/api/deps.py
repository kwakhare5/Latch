from dataclasses import dataclass
from datetime import date as dt_date
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, Request

from app.adapters.dineout import DineoutAdapter
from app.adapters.stub import StubAdapter
from app.auth import get_session
from app.config import load_settings
from app.settler import SettlerState

SESSION_COOKIE = "latch_session"
DEMO_USER_ID = "demo_user"

settings = load_settings()


@dataclass(frozen=True)
class AdapterContext:
    user_id: str
    adapter: StubAdapter | DineoutAdapter | None
    is_authenticated: bool


@dataclass
class SessionStats:
    duplicates_blocked: int = 0
    booking_calls: int = 0
    confirmed_this_session: int = 0


def ensure_state(app: FastAPI) -> None:
    if not hasattr(app.state, "stub_adapter"):
        app.state.stub_adapter = StubAdapter()
    if not hasattr(app.state, "settler_state"):
        app.state.settler_state = SettlerState()
    if not hasattr(app.state, "session_stats"):
        app.state.session_stats = {
            "stub": SessionStats(),
            "dineout": SessionStats(),
        }


def record_outcome_stats(
    app: FastAPI,
    adapter_name: str,
    *,
    deduplicated: bool,
    status: str,
) -> None:
    stats: SessionStats = app.state.session_stats.setdefault(adapter_name, SessionStats())
    if deduplicated:
        stats.duplicates_blocked += 1
        return
    if adapter_name != "stub":
        stats.booking_calls += 1
    if status == "confirmed":
        stats.confirmed_this_session += 1


def current_user_and_adapter(request: Request) -> AdapterContext:
    """Return the active user and adapter context for the configured mode."""
    if settings.adapter_mode == "stub":
        return AdapterContext(
            user_id=DEMO_USER_ID,
            adapter=request.app.state.stub_adapter,
            is_authenticated=True,
        )
    session = get_session(settings, request.cookies.get(SESSION_COOKIE))
    if not session:
        return AdapterContext(user_id="guest", adapter=None, is_authenticated=False)
    return AdapterContext(
        user_id=session.user_id,
        adapter=DineoutAdapter(settings, session.access_token),
        is_authenticated=True,
    )


def next_demo_slot() -> tuple[str, str, str]:
    token = uuid4().hex[:6]
    return f"rest-demo-{token}", dt_date.today().isoformat(), f"demo-{token}"


def serialize_action(action: Any) -> dict[str, Any]:
    return {
        "id": str(action.id),
        "user_id": action.user_id,
        "adapter": action.adapter,
        "tool_name": action.tool_name,
        "idempotency_key": action.idempotency_key,
        "status": action.status,
        "vendor_order_id": action.vendor_order_id,
        "cart_key": action.cart_key,
        "amount_inr": action.amount_inr,
        "payment_state": action.payment_state,
        "check_count": action.check_count,
        "needs_human": action.needs_human,
        "failure_reason": action.failure_reason,
        "created_at": action.created_at.isoformat(),
        "updated_at": action.updated_at.isoformat(),
    }


def serialize_metrics(metrics: dict[str, Any]) -> dict[str, Any]:
    return {
        "total_actions": metrics["total_actions"],
        "confirmed": metrics["confirmed"],
        "unknown": metrics["unknown"],
        "failed": metrics["failed"],
        "pending": metrics["pending"],
        "needs_human": metrics["needs_human"],
        "unknown_rate": float(metrics["unknown_rate"]) if metrics["unknown_rate"] is not None else None,
        "median_settle_seconds": (
            float(metrics["median_settle_seconds"])
            if metrics["median_settle_seconds"] is not None
            else None
        ),
        "failures_by_tool": metrics["failures_by_tool"],
    }
