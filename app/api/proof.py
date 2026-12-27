import asyncio
from uuid import uuid4

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.adapters.base import BookingRequest
from app.adapters.stub import StubAdapter
from app.api.deps import (
    DEMO_USER_ID,
    SessionStats,
    ensure_state,
    next_demo_slot,
    record_outcome_stats,
    serialize_action,
    serialize_metrics,
    settings,
)
from app.db import (
    get_action,
    get_proof_metrics,
    insert_pending_action,
    recover_pending_actions,
)
from app.guard import NEUTRAL_BOOK_TOOL, book_free, compute_request_fingerprint

router = APIRouter()


@router.get("/api/proof")
def api_proof(
    request: Request,
    adapter: str = Query(default="stub"),
) -> JSONResponse:
    ensure_state(request.app)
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
            "metrics": serialize_metrics(metrics),
            "session_stats": {
                "duplicates_blocked": stats.duplicates_blocked,
                "booking_calls": display_calls,
                "confirmed_this_session": stats.confirmed_this_session,
            },
            "calls_per_confirmed": calls_per_confirmed,
        }
    )


@router.post("/api/proof/demo/double-tap")
async def api_demo_double_tap(request: Request) -> JSONResponse:
    ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = next_demo_slot()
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
        record_outcome_stats(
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


@router.post("/api/proof/demo/timeout")
async def api_demo_timeout(request: Request) -> JSONResponse:
    ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = next_demo_slot()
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
    record_outcome_stats(
        request.app,
        stub.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    return JSONResponse(
        {
            "title": "Timeout",
            "level": "unknown",
            "action": serialize_action(outcome.action),
            "result": (
                f"Saved as {outcome.action.status} with orderId "
                f"{outcome.action.vendor_order_id} ({calls_made} call, 0 retries). "
                "Settler or Check Status will verify it."
            ),
        }
    )


@router.post("/api/proof/demo/crash")
def api_demo_crash(request: Request) -> JSONResponse:
    ensure_state(request.app)
    stub: StubAdapter = request.app.state.stub_adapter
    rest_id, date_str, slot_str = next_demo_slot()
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
            "action": serialize_action(updated) if updated else None,
            "result": (
                f"Recovered {recovered} pending row(s) -> status={final_status}, "
                f"needs_human={needs_human} ({calls_made} booking calls)."
            ),
        }
    )
