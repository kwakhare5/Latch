import html
import psycopg
from fastapi import FastAPI, Query, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse

from app.adapters.dineout import DineoutAdapter
from app.auth import (
    AuthError,
    complete_login,
    delete_session,
    get_session,
    start_login,
)
from app.config import load_settings

SESSION_COOKIE = "latch_session"

settings = load_settings()
app = FastAPI(title="Latch")


@app.get("/health")
def health() -> JSONResponse:
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
            ok = cur.fetchone() == (1,)
    return JSONResponse({"ok": ok, "phase": "m0"})


@app.get("/", response_class=HTMLResponse)
def home(request: Request) -> str:
    session = get_session(settings, request.cookies.get(SESSION_COOKIE))
    if not session:
        return """
        <!doctype html>
        <html><head><title>Latch — Connect</title></head>
        <body style="font-family:system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 16px;">
          <h1>Latch (M0 — Connect)</h1>
          <p>Not connected to Swiggy Dineout yet.</p>
          <p><a href="/auth/login">Log in with Swiggy</a></p>
        </body></html>
        """
    user_label = html.escape(session.user_id)
    return f"""
    <!doctype html>
    <html><head><title>Latch — Connected</title></head>
    <body style="font-family:system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 16px;">
      <h1>Latch (M0 — Connected)</h1>
      <p>Signed in as <code>{user_label}</code></p>
      <p><a href="/api/tools">List Dineout MCP tools</a></p>
      <form action="/api/search" method="get" style="display:grid;gap:8px;max-width:360px;">
        <label>Query <input name="q" value="Indiranagar" required /></label>
        <label>Latitude <input name="lat" value="12.9716" required /></label>
        <label>Longitude <input name="lng" value="77.6412" required /></label>
        <button type="submit">Search Restaurants (read-only)</button>
      </form>
      <form action="/auth/logout" method="post" style="margin-top:16px;">
        <button type="submit">Log out</button>
      </form>
    </body></html>
    """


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
    response = RedirectResponse(url="/", status_code=302)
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
    response = RedirectResponse(url="/", status_code=302)
    response.delete_cookie(SESSION_COOKIE)
    return response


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
