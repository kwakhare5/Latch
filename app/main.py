import asyncio
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import date as dt_date
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from uuid import UUID, uuid4

import psycopg
from fastapi import FastAPI, Form, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

from app.adapters.base import BookingRequest
from app.adapters.dineout import DineoutAdapter
from app.adapters.stub import StubAdapter
from app.auth import (
    AuthError,
    complete_login,
    delete_session,
    get_session,
    start_login,
)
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
from app.settler import DEFAULT_MAX_CHECKS, SettlerState, run_settler_loop

SESSION_COOKIE = "latch_session"
DEMO_USER_ID = "demo_user"
BASE_DIR = Path(__file__).resolve().parent

settings = load_settings()
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@dataclass
class SessionStats:
    duplicates_blocked: int = 0
    booking_calls: int = 0
    confirmed_this_session: int = 0


def _ensure_state(app: FastAPI) -> None:
    if not hasattr(app.state, "stub_adapter"):
        app.state.stub_adapter = StubAdapter()
    if not hasattr(app.state, "settler_state"):
        app.state.settler_state = SettlerState()
    if not hasattr(app.state, "session_stats"):
        app.state.session_stats = {
            "stub": SessionStats(),
            "dineout": SessionStats(),
        }


def _record_outcome_stats(app: FastAPI, adapter_name: str, *, deduplicated: bool, status: str) -> None:
    stats: SessionStats = app.state.session_stats.setdefault(adapter_name, SessionStats())
    if deduplicated:
        stats.duplicates_blocked += 1
        return
    if adapter_name != "stub":
        stats.booking_calls += 1
    if status == "confirmed":
        stats.confirmed_this_session += 1


def _current_user_and_adapter(
    request: Request,
) -> tuple[str, Any | None, bool]:
    """Return `(user_id, adapter_or_none, is_authenticated)` for current mode."""
    if settings.adapter_mode == "stub":
        return DEMO_USER_ID, request.app.state.stub_adapter, True
    session = get_session(settings, request.cookies.get(SESSION_COOKIE))
    if not session:
        return "guest", None, False
    return session.user_id, DineoutAdapter(settings, session.access_token), True


def _next_demo_slot() -> tuple[str, str, str]:
    token = uuid4().hex[:6]
    return f"rest-demo-{token}", dt_date.today().isoformat(), f"demo-{token}"


@asynccontextmanager
async def lifespan(app: FastAPI):
    _ensure_state(app)
    recover_pending_actions(settings.database_url)
    settler_task: asyncio.Task[None] | None = None
    if settings.adapter_mode == "stub":
        settler_task = asyncio.create_task(
            run_settler_loop(
                settings.database_url,
                app.state.stub_adapter,
                app.state.settler_state,
            )
        )
    try:
        yield
    finally:
        if settler_task is not None:
            settler_task.cancel()
            try:
                await settler_task
            except asyncio.CancelledError:
                pass


app = FastAPI(title="Latch", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")
_ensure_state(app)


class BookApiPayload(BaseModel):
    restaurant_id: str
    date: str
    slot_time: str
    guests: int = Field(ge=1, le=12)


def _serialize_action(action: Any) -> dict[str, Any]:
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


def _serialize_metrics(metrics: dict[str, Any]) -> dict[str, Any]:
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


@app.get("/health")
def health() -> JSONResponse:
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
            ok = cur.fetchone() == (1,)
    return JSONResponse({"ok": ok, "phase": "phase-3", "adapter_mode": settings.adapter_mode})


@app.get("/", response_class=HTMLResponse)
def landing_view(request: Request):
    _ensure_state(request.app)
    # Zero external provider calls on Landing load.
    metrics = get_proof_metrics(settings.database_url, adapter=settings.adapter_mode)
    return templates.TemplateResponse(
        request=request,
        name="landing.html",
        context={
            "title": "Book once. Never twice.",
            "active_tab": "home",
            "adapter_mode": settings.adapter_mode,
            "metrics": metrics,
        },
    )


@app.get("/book", response_class=HTMLResponse)
async def book_view(
    request: Request,
    q: str = Query(default="Indiranagar"),
    date: str = Query(default_factory=lambda: dt_date.today().isoformat()),
    guests: int = Query(default=2, ge=1, le=12),
    restaurant_id: str | None = Query(default=None),
    action_id: str | None = Query(default=None),
    deduped: int = Query(default=0),
    error: str | None = Query(default=None),
):
    _ensure_state(request.app)
    user_id, adapter, is_authenticated = _current_user_and_adapter(request)

    restaurants: list[dict[str, Any]] = []
    selected_restaurant: dict[str, Any] | None = None
    slots: list[dict[str, Any]] = []
    flash_error = error

    if adapter is not None:
        if settings.adapter_mode == "stub":
            restaurants = await adapter.search_restaurants(q, 12.9716, 77.6412)
            if restaurant_id:
                selected_restaurant = await adapter.get_restaurant_details(restaurant_id)
                slots = await adapter.get_available_slots(restaurant_id, date, guests)
        else:
            flash_error = flash_error or (
                "Live Dineout writes are scheduled for Phase 6. "
                "Read-only search is available via /api/search."
            )

    flash_action = None
    if action_id:
        try:
            flash_action = get_action(settings.database_url, UUID(action_id))
        except ValueError:
            flash_action = None

    return templates.TemplateResponse(
        request=request,
        name="book.html",
        context={
            "title": "Book",
            "active_tab": "book",
            "adapter_mode": settings.adapter_mode,
            "user_id": user_id,
            "is_authenticated": is_authenticated,
            "q": q,
            "date": date,
            "guests": guests,
            "restaurants": restaurants,
            "selected_restaurant": selected_restaurant,
            "slots": slots,
            "flash_action": flash_action,
            "flash_deduplicated": bool(deduped),
            "flash_error": flash_error,
        },
    )


@app.post("/book")
async def book_submit(
    request: Request,
    restaurant_id: str = Form(...),
    date: str = Form(...),
    slot_time: str = Form(...),
    guests: int = Form(...),
    q: str = Form(default="Indiranagar"),
):
    _ensure_state(request.app)
    user_id, adapter, is_authenticated = _current_user_and_adapter(request)
    if not is_authenticated or adapter is None:
        return RedirectResponse(url="/book?error=Please+log+in+with+Swiggy+first.", status_code=303)

    if settings.adapter_mode != "stub":
        return RedirectResponse(
            url="/book?error=Live+Dineout+booking+writes+are+not+enabled+until+Phase+6.",
            status_code=303,
        )

    booking_req = BookingRequest(
        restaurant_id=restaurant_id,
        date=date,
        slot_time=slot_time,
        guests=guests,
    )
    outcome = await book_free(
        settings.database_url,
        adapter,
        user_id=user_id,
        request=booking_req,
    )
    _record_outcome_stats(
        request.app,
        adapter.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    params = urlencode(
        {
            "q": q,
            "date": date,
            "guests": guests,
            "restaurant_id": restaurant_id,
            "action_id": str(outcome.action.id),
            "deduped": "1" if outcome.deduplicated else "0",
        }
    )
    return RedirectResponse(url=f"/book?{params}", status_code=303)


@app.get("/ledger", response_class=HTMLResponse)
def ledger_view(
    request: Request,
    msg: str | None = Query(default=None),
    level: str | None = Query(default=None),
):
    _ensure_state(request.app)
    # Zero external provider calls on Ledger load.
    actions = list_actions(settings.database_url, limit=100)
    return templates.TemplateResponse(
        request=request,
        name="ledger.html",
        context={
            "title": "Ledger",
            "active_tab": "ledger",
            "adapter_mode": settings.adapter_mode,
            "actions": actions,
            "flash_message": msg,
            "flash_level": level,
        },
    )


@app.post("/ledger/{action_id}/check")
async def ledger_check_status(request: Request, action_id: UUID):
    _ensure_state(request.app)
    action = get_action(settings.database_url, action_id)
    if action is None:
        return RedirectResponse(
            url="/ledger?msg=Action+not+found.&level=failed",
            status_code=303,
        )
    if not action.vendor_order_id:
        return RedirectResponse(
            url="/ledger?msg=No+order+ID+exists+for+this+Action.+Check+the+Swiggy+app+or+call+080-67466729.&level=unknown",
            status_code=303,
        )
    if action.check_count >= DEFAULT_MAX_CHECKS:
        return RedirectResponse(
            url="/ledger?msg=Max+status+checks+(7)+reached.+Please+verify+manually.&level=unknown",
            status_code=303,
        )

    if action.adapter == "stub":
        adapter = request.app.state.stub_adapter
    else:
        return RedirectResponse(
            url="/ledger?msg=Live+Dineout+status+checks+are+not+enabled+until+Phase+6.&level=unknown",
            status_code=303,
        )

    updated = await check_action_status(
        settings.database_url,
        adapter,
        action_id,
        max_checks=DEFAULT_MAX_CHECKS,
    )
    if updated.status == "confirmed":
        msg = f"Status check settled Action to confirmed (order {updated.vendor_order_id})."
        level = "confirmed"
    elif updated.status == "failed":
        msg = f"Status check settled Action to failed: {updated.failure_reason or 'cancelled'}."
        level = "failed"
    else:
        msg = f"Still unknown after check {updated.check_count} of {DEFAULT_MAX_CHECKS}."
        level = "unknown"
    params = urlencode({"msg": msg, "level": level})
    return RedirectResponse(url=f"/ledger?{params}", status_code=303)


@app.get("/proof", response_class=HTMLResponse)
def proof_view(
    request: Request,
    adapter: str = Query(default="stub"),
    demo_title: str | None = Query(default=None),
    demo_result: str | None = Query(default=None),
    demo_level: str | None = Query(default=None),
):
    _ensure_state(request.app)
    selected_adapter = adapter if adapter in ("stub", "dineout") else "stub"
    metrics = get_proof_metrics(settings.database_url, adapter=selected_adapter)

    stats: SessionStats = request.app.state.session_stats.setdefault(
        selected_adapter,
        SessionStats(),
    )
    if selected_adapter == "stub":
        stub: StubAdapter = request.app.state.stub_adapter
        live_calls = stub.count_calls("place_booking")
        display_stats = SessionStats(
            duplicates_blocked=stats.duplicates_blocked,
            booking_calls=live_calls,
            confirmed_this_session=stats.confirmed_this_session,
        )
    else:
        display_stats = stats

    calls_per_confirmed = (
        display_stats.booking_calls / display_stats.confirmed_this_session
        if display_stats.confirmed_this_session > 0
        else None
    )
    return templates.TemplateResponse(
        request=request,
        name="proof.html",
        context={
            "title": "Proof & Demo",
            "active_tab": "proof",
            "adapter_mode": settings.adapter_mode,
            "selected_adapter": selected_adapter,
            "metrics": metrics,
            "session_stats": display_stats,
            "calls_per_confirmed": calls_per_confirmed,
            "demo_title": demo_title,
            "demo_result": demo_result,
            "demo_level": demo_level,
        },
    )


@app.post("/proof/demo/double-tap")
async def demo_double_tap(request: Request):
    _ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = _next_demo_slot()
    stub.set_fault("normal", restaurant_id=rest_id)

    calls_before = stub.count_calls("place_booking")
    booking_req = BookingRequest(
        restaurant_id=rest_id,
        date=date_str,
        slot_time=slot_str,
        guests=2,
    )
    outcomes = await asyncio.gather(
        book_free(settings.database_url, stub, user_id=DEMO_USER_ID, request=booking_req),
        book_free(settings.database_url, stub, user_id=DEMO_USER_ID, request=booking_req),
    )
    calls_made = stub.count_calls("place_booking") - calls_before
    for outcome in outcomes:
        _record_outcome_stats(
            request.app,
            stub.name,
            deduplicated=outcome.deduplicated,
            status=outcome.action.status,
        )
    deduped_count = sum(1 for o in outcomes if o.deduplicated)
    params = urlencode(
        {
            "adapter": "stub",
            "demo_title": "Double-Tap",
            "demo_result": (
                f"2 concurrent calls fired -> {calls_made} booking call made, "
                f"{deduped_count} duplicate blocked."
            ),
            "demo_level": "confirmed",
        }
    )
    return RedirectResponse(url=f"/proof?{params}", status_code=303)


@app.post("/proof/demo/timeout")
async def demo_timeout(request: Request):
    _ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = _next_demo_slot()
    stub.set_fault("timeout_with_order", restaurant_id=rest_id)

    calls_before = stub.count_calls("place_booking")
    booking_req = BookingRequest(
        restaurant_id=rest_id,
        date=date_str,
        slot_time=slot_str,
        guests=2,
    )
    outcome = await book_free(
        settings.database_url,
        stub,
        user_id=DEMO_USER_ID,
        request=booking_req,
    )
    calls_made = stub.count_calls("place_booking") - calls_before
    _record_outcome_stats(
        request.app,
        stub.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    params = urlencode(
        {
            "adapter": "stub",
            "demo_title": "Timeout",
            "demo_result": (
                f"Saved as {outcome.action.status} with orderId "
                f"{outcome.action.vendor_order_id} ({calls_made} call, 0 retries). "
                "Settler or Check Status will verify it."
            ),
            "demo_level": "unknown",
        }
    )
    return RedirectResponse(url=f"/proof?{params}", status_code=303)


@app.post("/proof/demo/crash")
def demo_crash_recovery(request: Request):
    _ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = _next_demo_slot()
    calls_before = stub.count_calls("place_booking")

    fingerprint = compute_request_fingerprint(
        restaurant_id=rest_id,
        date=date_str,
        slot_time=slot_str,
        guests=2,
    )
    action, _ = insert_pending_action(
        settings.database_url,
        user_id=DEMO_USER_ID,
        adapter="stub",
        tool_name=NEUTRAL_BOOK_TOOL,
        request_fingerprint=fingerprint,
        idempotency_key=f"demo-crash-{uuid4().hex[:8]}",
        payment_state="not_needed",
    )
    recovered = recover_pending_actions(settings.database_url, user_id=DEMO_USER_ID)
    calls_made = stub.count_calls("place_booking") - calls_before
    updated = get_action(settings.database_url, action.id)
    final_status = updated.status if updated else "unknown"
    needs_human = updated.needs_human if updated else True
    params = urlencode(
        {
            "adapter": "stub",
            "demo_title": "Crash Recovery",
            "demo_result": (
                f"Recovered {recovered} pending row(s) -> status={final_status}, "
                f"needs_human={needs_human} ({calls_made} booking calls)."
            ),
            "demo_level": "unknown",
        }
    )
    return RedirectResponse(url=f"/proof?{params}", status_code=303)


@app.get("/auth/login")
def auth_login():
    try:
        url = start_login(settings)
    except AuthError as exc:
        return JSONResponse({"error": str(exc)}, status_code=502)
    return RedirectResponse(url=url, status_code=302)


@app.get("/auth/callback")
def auth_callback(code: str = Query(...), state: str = Query(...)):
    try:
        session = complete_login(settings, code=code, state=state)
    except AuthError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    response = RedirectResponse(url="/book", status_code=302)
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session.session_id,
        httponly=True,
        samesite="lax",
    )
    return response


@app.post("/auth/logout")
def auth_logout(request: Request):
    delete_session(settings, request.cookies.get(SESSION_COOKIE))
    response = RedirectResponse(url="/book", status_code=302)
    response.delete_cookie(SESSION_COOKIE)
    return response


@app.get("/api/overview")
def api_overview(request: Request) -> JSONResponse:
    _ensure_state(request.app)
    metrics = get_proof_metrics(settings.database_url, adapter=settings.adapter_mode)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "metrics": _serialize_metrics(metrics),
        }
    )


@app.get("/api/restaurants")
async def api_restaurants(
    request: Request,
    q: str = Query(default="Indiranagar"),
) -> JSONResponse:
    _ensure_state(request.app)
    user_id, adapter, is_authenticated = _current_user_and_adapter(request)
    if not is_authenticated or adapter is None:
        return JSONResponse(
            {
                "adapter_mode": settings.adapter_mode,
                "user_id": user_id,
                "is_authenticated": False,
                "restaurants": [],
            }
        )
    if settings.adapter_mode != "stub":
        return JSONResponse(
            {"error": "Live Dineout writes are scheduled for Phase 6."},
            status_code=400,
        )
    restaurants = await adapter.search_restaurants(q, 12.9716, 77.6412)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "user_id": user_id,
            "is_authenticated": True,
            "restaurants": restaurants,
        }
    )


@app.get("/api/restaurants/{restaurant_id}/slots")
async def api_restaurant_slots(
    request: Request,
    restaurant_id: str,
    date: str = Query(default_factory=lambda: dt_date.today().isoformat()),
    guests: int = Query(default=2, ge=1, le=12),
) -> JSONResponse:
    _ensure_state(request.app)
    _, adapter, is_authenticated = _current_user_and_adapter(request)
    if not is_authenticated or adapter is None:
        return JSONResponse({"error": "Not authenticated"}, status_code=401)
    if settings.adapter_mode != "stub":
        return JSONResponse(
            {"error": "Live Dineout slots are scheduled for Phase 6."},
            status_code=400,
        )
    restaurant = await adapter.get_restaurant_details(restaurant_id)
    slots = await adapter.get_available_slots(restaurant_id, date, guests)
    return JSONResponse({"restaurant": restaurant, "slots": slots})


@app.post("/api/book")
async def api_book(request: Request, payload: BookApiPayload) -> JSONResponse:
    _ensure_state(request.app)
    user_id, adapter, is_authenticated = _current_user_and_adapter(request)
    if not is_authenticated or adapter is None:
        return JSONResponse({"error": "Please log in with Swiggy first."}, status_code=401)
    if settings.adapter_mode != "stub":
        return JSONResponse(
            {"error": "Live Dineout booking writes are not enabled until Phase 6."},
            status_code=400,
        )
    booking_req = BookingRequest(
        restaurant_id=payload.restaurant_id,
        date=payload.date,
        slot_time=payload.slot_time,
        guests=payload.guests,
    )
    outcome = await book_free(
        settings.database_url,
        adapter,
        user_id=user_id,
        request=booking_req,
    )
    _record_outcome_stats(
        request.app,
        adapter.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    return JSONResponse(
        {
            "action": _serialize_action(outcome.action),
            "deduplicated": outcome.deduplicated,
        }
    )


@app.get("/api/ledger")
def api_ledger(request: Request) -> JSONResponse:
    _ensure_state(request.app)
    actions = list_actions(settings.database_url, limit=100)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "actions": [_serialize_action(a) for a in actions],
        }
    )


@app.post("/api/ledger/{action_id}/check")
async def api_ledger_check(request: Request, action_id: UUID) -> JSONResponse:
    _ensure_state(request.app)
    action = get_action(settings.database_url, action_id)
    if action is None:
        return JSONResponse({"error": "Action not found."}, status_code=404)
    if not action.vendor_order_id:
        return JSONResponse(
            {"error": "No order ID exists for this Action. Check Swiggy app or call 080-67466729."},
            status_code=400,
        )
    if action.check_count >= DEFAULT_MAX_CHECKS:
        return JSONResponse(
            {"error": "Max status checks (7) reached. Please verify manually."},
            status_code=400,
        )
    if action.adapter != "stub":
        return JSONResponse(
            {"error": "Live Dineout status checks are not enabled until Phase 6."},
            status_code=400,
        )
    updated = await check_action_status(
        settings.database_url,
        request.app.state.stub_adapter,
        action_id,
        max_checks=DEFAULT_MAX_CHECKS,
    )
    if updated.status == "confirmed":
        msg = f"Settled to confirmed ({updated.vendor_order_id})."
        level = "confirmed"
    elif updated.status == "failed":
        msg = f"Settled to failed: {updated.failure_reason or 'cancelled'}."
        level = "failed"
    else:
        msg = f"Still unknown after check {updated.check_count} of {DEFAULT_MAX_CHECKS}."
        level = "unknown"
    return JSONResponse(
        {
            "action": _serialize_action(updated),
            "message": msg,
            "level": level,
        }
    )


@app.get("/api/proof")
def api_proof(
    request: Request,
    adapter: str = Query(default="stub"),
) -> JSONResponse:
    _ensure_state(request.app)
    selected_adapter = adapter if adapter in ("stub", "dineout") else "stub"
    metrics = get_proof_metrics(settings.database_url, adapter=selected_adapter)
    stats: SessionStats = request.app.state.session_stats.setdefault(
        selected_adapter,
        SessionStats(),
    )
    if selected_adapter == "stub":
        stub: StubAdapter = request.app.state.stub_adapter
        display_calls = stub.count_calls("place_booking")
    else:
        display_calls = stats.booking_calls
    calls_per_confirmed = (
        display_calls / stats.confirmed_this_session
        if stats.confirmed_this_session > 0
        else None
    )
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "selected_adapter": selected_adapter,
            "metrics": _serialize_metrics(metrics),
            "session_stats": {
                "duplicates_blocked": stats.duplicates_blocked,
                "booking_calls": display_calls,
                "confirmed_this_session": stats.confirmed_this_session,
            },
            "calls_per_confirmed": calls_per_confirmed,
        }
    )


@app.post("/api/proof/demo/double-tap")
async def api_demo_double_tap(request: Request) -> JSONResponse:
    _ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = _next_demo_slot()
    stub.set_fault("normal", restaurant_id=rest_id)
    calls_before = stub.count_calls("place_booking")
    booking_req = BookingRequest(
        restaurant_id=rest_id,
        date=date_str,
        slot_time=slot_str,
        guests=2,
    )
    outcomes = await asyncio.gather(
        book_free(settings.database_url, stub, user_id=DEMO_USER_ID, request=booking_req),
        book_free(settings.database_url, stub, user_id=DEMO_USER_ID, request=booking_req),
    )
    calls_made = stub.count_calls("place_booking") - calls_before
    for outcome in outcomes:
        _record_outcome_stats(
            request.app,
            stub.name,
            deduplicated=outcome.deduplicated,
            status=outcome.action.status,
        )
    deduped_count = sum(1 for o in outcomes if o.deduplicated)
    return JSONResponse(
        {
            "title": "Double-Tap",
            "level": "confirmed",
            "calls_made": calls_made,
            "deduped_count": deduped_count,
            "result": f"2 concurrent calls fired -> {calls_made} booking call made, {deduped_count} duplicate blocked.",
        }
    )


@app.post("/api/proof/demo/timeout")
async def api_demo_timeout(request: Request) -> JSONResponse:
    _ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = _next_demo_slot()
    stub.set_fault("timeout_with_order", restaurant_id=rest_id)
    calls_before = stub.count_calls("place_booking")
    booking_req = BookingRequest(
        restaurant_id=rest_id,
        date=date_str,
        slot_time=slot_str,
        guests=2,
    )
    outcome = await book_free(
        settings.database_url,
        stub,
        user_id=DEMO_USER_ID,
        request=booking_req,
    )
    calls_made = stub.count_calls("place_booking") - calls_before
    _record_outcome_stats(
        request.app,
        stub.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    return JSONResponse(
        {
            "title": "Timeout",
            "level": "unknown",
            "action": _serialize_action(outcome.action),
            "result": (
                f"Saved as {outcome.action.status} with orderId "
                f"{outcome.action.vendor_order_id} ({calls_made} call, 0 retries). "
                "Settler or Check Status will verify it."
            ),
        }
    )


@app.post("/api/proof/demo/crash")
def api_demo_crash(request: Request) -> JSONResponse:
    _ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = _next_demo_slot()
    calls_before = stub.count_calls("place_booking")
    fingerprint = compute_request_fingerprint(
        restaurant_id=rest_id,
        date=date_str,
        slot_time=slot_str,
        guests=2,
    )
    action, _ = insert_pending_action(
        settings.database_url,
        user_id=DEMO_USER_ID,
        adapter="stub",
        tool_name=NEUTRAL_BOOK_TOOL,
        request_fingerprint=fingerprint,
        idempotency_key=f"demo-crash-{uuid4().hex[:8]}",
        payment_state="not_needed",
    )
    recovered = recover_pending_actions(settings.database_url, user_id=DEMO_USER_ID)
    calls_made = stub.count_calls("place_booking") - calls_before
    updated = get_action(settings.database_url, action.id)
    final_status = updated.status if updated else "unknown"
    needs_human = updated.needs_human if updated else True
    return JSONResponse(
        {
            "title": "Crash Recovery",
            "level": "unknown",
            "recovered": recovered,
            "action": _serialize_action(updated) if updated else None,
            "result": (
                f"Recovered {recovered} pending row(s) -> status={final_status}, "
                f"needs_human={needs_human} ({calls_made} booking calls)."
            ),
        }
    )


@app.get("/api/tools")
async def api_tools(request: Request) -> JSONResponse:
    session = get_session(settings, request.cookies.get(SESSION_COOKIE))
    if not session:
        return JSONResponse({"error": "Not logged in"}, status_code=401)
    adapter = DineoutAdapter(settings, session.access_token)
    try:
        tools = await adapter.list_tools()
    except Exception as exc:
        return JSONResponse({"error": f"Swiggy MCP call failed: {type(exc).__name__}"}, status_code=502)
    return JSONResponse({"tools": tools})


@app.get("/api/search")
async def api_search(
    request: Request,
    q: str = Query(...),
    lat: float = Query(...),
    lng: float = Query(...),
) -> JSONResponse:
    session = get_session(settings, request.cookies.get(SESSION_COOKIE))
    if not session:
        return JSONResponse({"error": "Not logged in"}, status_code=401)
    adapter = DineoutAdapter(settings, session.access_token)
    try:
        result = await adapter.search_restaurants(query=q, latitude=lat, longitude=lng)
    except Exception as exc:
        return JSONResponse({"error": f"Swiggy MCP search failed: {type(exc).__name__}"}, status_code=502)
    return JSONResponse({"result": str(result)})
