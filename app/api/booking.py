from datetime import date as dt_date

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.adapters.base import BookingRequest
from app.adapters.dineout import DineoutAdapter
from app.api.deps import (
    SESSION_COOKIE,
    current_user_and_adapter,
    ensure_state,
    record_outcome_stats,
    serialize_action,
    serialize_metrics,
    settings,
)
from app.auth import get_session
from app.db import get_proof_metrics
from app.guard import book_free

router = APIRouter()


class BookApiPayload(BaseModel):
    restaurant_id: str
    date: str
    slot_time: str
    guests: int = Field(ge=1, le=12)


@router.get("/api/overview")
def api_overview(request: Request) -> JSONResponse:
    ensure_state(request.app)
    metrics = get_proof_metrics(settings.database_url, adapter=settings.adapter_mode)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "metrics": serialize_metrics(metrics),
        }
    )


@router.get("/api/restaurants")
async def api_restaurants(
    request: Request,
    q: str = Query(default="Indiranagar"),
) -> JSONResponse:
    ensure_state(request.app)
    user_id, adapter, is_authenticated = current_user_and_adapter(request)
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


@router.get("/api/restaurants/{restaurant_id}/slots")
async def api_restaurant_slots(
    request: Request,
    restaurant_id: str,
    date: str = Query(default_factory=lambda: dt_date.today().isoformat()),
    guests: int = Query(default=2, ge=1, le=12),
) -> JSONResponse:
    ensure_state(request.app)
    _, adapter, is_authenticated = current_user_and_adapter(request)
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


@router.post("/api/book")
async def api_book(request: Request, payload: BookApiPayload) -> JSONResponse:
    ensure_state(request.app)
    user_id, adapter, is_authenticated = current_user_and_adapter(request)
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
    record_outcome_stats(
        request.app,
        adapter.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    return JSONResponse(
        {
            "action": serialize_action(outcome.action),
            "deduplicated": outcome.deduplicated,
        }
    )


@router.get("/api/tools")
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


@router.get("/api/search")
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
