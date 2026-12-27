from uuid import UUID

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.api.deps import ensure_state, serialize_action, settings
from app.db import get_action, list_actions
from app.guard import check_action_status
from app.settler import DEFAULT_MAX_CHECKS

router = APIRouter()


@router.get("/api/ledger")
def api_ledger(request: Request) -> JSONResponse:
    ensure_state(request.app)
    actions = list_actions(settings.database_url, limit=100)
    return JSONResponse(
        {
            "adapter_mode": settings.adapter_mode,
            "actions": [serialize_action(a) for a in actions],
        }
    )


@router.post("/api/ledger/{action_id}/check")
async def api_ledger_check(request: Request, action_id: UUID) -> JSONResponse:
    ensure_state(request.app)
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
            "action": serialize_action(updated),
            "message": msg,
            "level": level,
        }
    )
