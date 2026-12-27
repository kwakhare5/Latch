from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.adapters.dineout import DineoutAdapter
from app.api.deps import SESSION_COOKIE, settings
from app.auth import get_session

router = APIRouter()


@router.get("/api/tools")
async def api_tools(request: Request) -> JSONResponse:
    session = get_session(settings, request.cookies.get(SESSION_COOKIE))
    if not session:
        return JSONResponse({"error": "Not logged in"}, status_code=401)
    adapter = DineoutAdapter(settings, session.access_token)
    try:
        tools = await adapter.list_tools()
    except Exception as exc:
        return JSONResponse(
            {"error": f"Swiggy MCP call failed: {type(exc).__name__}"},
            status_code=502,
        )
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
        return JSONResponse(
            {"error": f"Swiggy MCP search failed: {type(exc).__name__}"},
            status_code=502,
        )
    return JSONResponse({"result": str(result)})
