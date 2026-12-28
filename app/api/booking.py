from datetime import date as dt_date

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.adapters.base import BookingRequest
from app.adapters.stub import StubAdapter
from app.api.deps import (
    current_user_and_adapter,
    record_outcome_stats,
    serialize_action,
    serialize_metrics,
    settings,
)
from app.db import get_proof_metrics
from app.guard import book_free, book_paid

router = APIRouter()


class BookIntentRequest(BaseModel):
    restaurant_id: str
    date: str
    slot_time: str
    guests: int = Field(ge=1, le=12)
    deal_id: str = ""
    amount_inr: int | None = Field(default=None, ge=0)


@router.get("/api/overview")
def api_overview() -> JSONResponse:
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
    ctx = current_user_and_adapter(request)
    if not ctx.is_authenticated or ctx.adapter is None:
        return JSONResponse(
            {
                "adapter_mode": settings.adapter_mode,
                "user_id": ctx.user_id,
                "is_authenticated": False,
                "restaurants": [],
            }
        )
    if not isinstance(ctx.adapter, StubAdapter):
        return JSONResponse(
            {"error": "Live Dineout writes are scheduled for Phase 6."},
            status_code=400,
        )
    restaurants = await ctx.adapter.search_restaurants(q, 12.9716, 77.6412)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "user_id": ctx.user_id,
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
    ctx = current_user_and_adapter(request)
    if not ctx.is_authenticated or ctx.adapter is None:
        return JSONResponse({"error": "Not authenticated"}, status_code=401)
    if not isinstance(ctx.adapter, StubAdapter):
        return JSONResponse(
            {"error": "Live Dineout slots are scheduled for Phase 6."},
            status_code=400,
        )
    restaurant = await ctx.adapter.get_restaurant_details(restaurant_id)
    slots = await ctx.adapter.get_available_slots(restaurant_id, date, guests)
    return JSONResponse({"restaurant": restaurant, "slots": slots})


@router.post("/api/book")
async def api_book(request: Request, intent: BookIntentRequest) -> JSONResponse:
    ctx = current_user_and_adapter(request)
    if not ctx.is_authenticated or ctx.adapter is None:
        return JSONResponse({"error": "Please log in with Swiggy first."}, status_code=401)
    if not isinstance(ctx.adapter, StubAdapter):
        return JSONResponse(
            {"error": "Live Dineout booking writes are not enabled until Phase 6."},
            status_code=400,
        )
    is_paid = bool(
        intent.deal_id.strip()
        or (intent.amount_inr is not None and intent.amount_inr > 0)
    )
    booking_req = BookingRequest(
        restaurant_id=intent.restaurant_id,
        date=intent.date,
        slot_time=intent.slot_time,
        guests=intent.guests,
        deal_id=intent.deal_id.strip(),
        amount_inr=intent.amount_inr,
    )
    if is_paid:
        outcome = await book_paid(
            settings.database_url,
            ctx.adapter,
            user_id=ctx.user_id,
            request=booking_req,
        )
    else:
        outcome = await book_free(
            settings.database_url,
            ctx.adapter,
            user_id=ctx.user_id,
            request=booking_req,
        )
    record_outcome_stats(
        request.app,
        ctx.adapter.name,
        deduplicated=outcome.deduplicated,
        status=outcome.action.status,
    )
    return JSONResponse(
        {
            "action": serialize_action(outcome.action),
            "deduplicated": outcome.deduplicated,
        }
    )
