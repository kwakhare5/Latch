from uuid import UUID

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.api.deps import current_user_and_adapter, serialize_action, settings
from app.db import get_action, list_actions
from app.guard import check_action_status
from app.settler import DEFAULT_MAX_CHECKS

router = APIRouter()


@router.get("/api/ledger")
def api_ledger(request: Request) -> JSONResponse:
    ctx = current_user_and_adapter(request)
    if settings.adapter_mode == "dineout" and not ctx.is_authenticated:
        return JSONResponse({"error": "Please sign in with Swiggy first."}, status_code=401)
    actions = list_actions(
        settings.database_url,
        adapter=settings.adapter_mode,
        user_id=ctx.user_id,
        limit=100,
    )
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "actions": [serialize_action(a) for a in actions],
        }
    )


@router.post("/api/ledger/{action_id}/check")
async def api_ledger_check(request: Request, action_id: UUID) -> JSONResponse:
    ctx = current_user_and_adapter(request)
    if settings.adapter_mode == "dineout" and not ctx.is_authenticated:
        return JSONResponse({"error": "Please sign in with Swiggy first."}, status_code=401)
    action = get_action(settings.database_url, action_id)
    if action is None or action.user_id != ctx.user_id:
        return JSONResponse({"error": "Booking not found."}, status_code=404)
    if not action.vendor_order_id:
        return JSONResponse(
            {"error": "No order ID found. Check the Swiggy app or call 080-67466729."},
            status_code=400,
        )
    if action.check_count >= DEFAULT_MAX_CHECKS:
        return JSONResponse(
            {"error": "Reached 7 status checks. Check the Swiggy app or call 080-67466729."},
            status_code=400,
        )
    if action.adapter == "stub":
        adapter = request.app.state.stub_adapter
    elif action.adapter == "dineout":
        if settings.adapter_mode != "dineout" or ctx.adapter is None:
            return JSONResponse(
                {"error": "Connect Swiggy to check live bookings."},
                status_code=400,
            )
        adapter = ctx.adapter
    else:
        return JSONResponse(
            {"error": "Unsupported booking source."},
            status_code=400,
        )
    updated = await check_action_status(
        settings.database_url,
        adapter,
        action_id,
        max_checks=DEFAULT_MAX_CHECKS,
    )
    if updated.status == "confirmed":
        msg = f"Booked ({updated.vendor_order_id})."
        level = "confirmed"
    elif updated.status == "failed":
        msg = f"Booking failed: {updated.failure_reason or 'cancelled'}."
        level = "failed"
    else:
        msg = f"Still checking (attempt {updated.check_count} of {DEFAULT_MAX_CHECKS})."
        level = "unknown"
    return JSONResponse(
        {
            "action": serialize_action(updated),
            "message": msg,
            "level": level,
        }
    )
