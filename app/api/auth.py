from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse, RedirectResponse

from app.api.deps import SESSION_COOKIE, settings
from app.auth import AuthError, complete_login, delete_session, start_login

router = APIRouter()


@router.get("/auth/login")
def auth_login():
    try:
        url = start_login(settings)
    except AuthError as exc:
        return JSONResponse({"error": str(exc)}, status_code=502)
    return RedirectResponse(url=url, status_code=302)


@router.get("/auth/callback")
def auth_callback(code: str = Query(...), state: str = Query(...)):
    try:
        session = complete_login(settings, code=code, state=state)
    except AuthError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    response = RedirectResponse(url="/book", status_code=302)
    secure_cookie = settings.swiggy_redirect_uri.startswith("https://")
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session.session_id,
        httponly=True,
        samesite="lax",
        secure=secure_cookie,
    )
    return response


@router.post("/auth/logout")
def auth_logout(request: Request):
    delete_session(settings, request.cookies.get(SESSION_COOKIE))
    response = RedirectResponse(url="/book", status_code=302)
    response.delete_cookie(
        SESSION_COOKIE,
        secure=settings.swiggy_redirect_uri.startswith("https://"),
    )
    return response
