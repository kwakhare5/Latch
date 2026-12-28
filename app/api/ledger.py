from uuid import UUID

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.adapters.dineout import DineoutAdapter
from app.api.deps import SESSION_COOKIE, serialize_action, settings
from app.auth import get_session
from app.db import get_action, list_actions
from app.guard import check_action_status
from app.settler import DEFAULT_MAX_CHECKS

router = APIRouter()


@router.get("/api/ledger")
def api_ledger() -> JSONResponse:
    actions = list_actions(settings.database_url, limit=100)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "actions": [serialize_action(a) for a in actions],
        }
    )


@router.post("/api/ledger/{action_id}/check")
async def api_ledger_check(request: Request, action_id: UUID) -> JSONResponse:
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
    if action.adapter == "stub":
        adapter = request.app.state.stub_adapter
    elif action.adapter == "dineout":
        if settings.adapter_mode != "dineout":
            return JSONResponse(
                {"error": "Switch to Live Mode (ADAPTER_MODE=dineout) to check live Swiggy bookings."},
                status_code=400,
            )
        session = get_session(settings, request.cookies.get(SESSION_COOKIE))
        if not session:
            return JSONResponse({"error": "Please log in with Swiggy first."}, status_code=401)
        adapter = DineoutAdapter(settings, session.access_token)
    else:
        return JSONResponse(
            {"error": f"Unsupported adapter: {action.adapter}"},
            status_code=400,
        )
    updated = await check_action_status(
        settings.database_url,
        adapter,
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
            "action": serialize_action(updated),
            "message": msg,
            "level": level,
        }
    )
