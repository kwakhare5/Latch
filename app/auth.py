import base64
import hashlib
import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
import psycopg
from cryptography.fernet import Fernet, InvalidToken

from app.config import Settings

PROVIDER = "swiggy"
SCOPES = "mcp:tools mcp:resources mcp:prompts"
PENDING_LOGIN_TTL_SECONDS = 300


class AuthError(RuntimeError):
    """Raised when OAuth registration, login, or token refresh fails."""


@dataclass(frozen=True)
class UserSession:
    session_id: str
    user_id: str
    access_token: str
    refresh_token: str | None
    token_expires_at: datetime | None


@dataclass(frozen=True)
class _PendingLogin:
    code_verifier: str
    client_id: str
    created_at: float


_pending_logins: dict[str, _PendingLogin] = {}


def _fernet(settings: Settings) -> Fernet:
    return Fernet(settings.token_encryption_key.encode("utf-8"))


def _encrypt(settings: Settings, plaintext: str) -> str:
    return _fernet(settings).encrypt(plaintext.encode("utf-8")).decode("utf-8")


def _decrypt(settings: Settings, ciphertext: str) -> str:
    try:
        return _fernet(settings).decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken as exc:
        raise AuthError("Stored OAuth token could not be decrypted.") from exc


def _pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return verifier, challenge


def _extract_user_id(access_token: str) -> str:
    """Read sub claim without logging the token; fallback to stable hash."""
    parts = access_token.split(".")
    if len(parts) == 3:
        payload_b64 = parts[1] + "=" * (-len(parts[1]) % 4)
        try:
            import json

            payload = json.loads(base64.urlsafe_b64decode(payload_b64).decode("utf-8"))
            for key in ("sub", "user_id", "uid"):
                if payload.get(key):
                    return str(payload[key])
        except Exception:
            pass
    return "swiggy_" + hashlib.sha256(access_token.encode("utf-8")).hexdigest()[:16]


def _prune_pending_logins() -> None:
    now = time.monotonic()
    expired = [
        state
        for state, item in _pending_logins.items()
        if now - item.created_at > PENDING_LOGIN_TTL_SECONDS
    ]
    for state in expired:
        _pending_logins.pop(state, None)


def get_or_register_client_id(settings: Settings) -> str:
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT client_id
                FROM oauth_clients
                WHERE provider = %s AND redirect_uri = %s
                """,
                (PROVIDER, settings.swiggy_redirect_uri),
            )
            row = cur.fetchone()
            if row:
                return row[0]

    payload = {
        "client_name": "Latch Local",
        "redirect_uris": [settings.swiggy_redirect_uri],
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "token_endpoint_auth_method": "none",
        "scope": SCOPES,
    }
    resp = httpx.post(
        f"{settings.swiggy_auth_base}/register",
        json=payload,
        timeout=15.0,
    )
    if resp.status_code not in (200, 201):
        raise AuthError(f"OAuth client registration failed ({resp.status_code}).")
    client_id = resp.json().get("client_id")
    if not client_id:
        raise AuthError("OAuth client registration returned no client_id.")

    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO oauth_clients (provider, redirect_uri, client_id)
                VALUES (%s, %s, %s)
                ON CONFLICT (provider, redirect_uri)
                DO UPDATE SET client_id = EXCLUDED.client_id
                RETURNING client_id
                """,
                (PROVIDER, settings.swiggy_redirect_uri, client_id),
            )
            saved = cur.fetchone()[0]
        conn.commit()
    return saved


def start_login(settings: Settings) -> str:
    _prune_pending_logins()
    client_id = get_or_register_client_id(settings)
    verifier, challenge = _pkce_pair()
    state = secrets.token_urlsafe(24)
    _pending_logins[state] = _PendingLogin(
        code_verifier=verifier,
        client_id=client_id,
        created_at=time.monotonic(),
    )
    params = {
        "response_type": "code",
        "client_id": client_id,
        "redirect_uri": settings.swiggy_redirect_uri,
        "scope": SCOPES,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
        "state": state,
    }
    return f"{settings.swiggy_auth_base}/authorize?{urlencode(params)}"


def complete_login(settings: Settings, code: str, state: str) -> UserSession:
    _prune_pending_logins()
    pending = _pending_logins.pop(state, None)
    if pending is None:
        raise AuthError("Login session expired or state mismatch. Try logging in again.")

    resp = httpx.post(
        f"{settings.swiggy_auth_base}/token",
        data={
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": settings.swiggy_redirect_uri,
            "client_id": pending.client_id,
            "code_verifier": pending.code_verifier,
        },
        timeout=15.0,
    )
    if resp.status_code != 200:
        raise AuthError(f"Token exchange failed ({resp.status_code}).")
    data = resp.json()
    access_token = data.get("access_token")
    if not access_token:
        raise AuthError("Token exchange returned no access_token.")

    refresh_token = data.get("refresh_token")
    expires_in = data.get("expires_in")
    expires_at = (
        datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))
        if expires_in
        else None
    )
    user_id = _extract_user_id(access_token)
    session_id = secrets.token_urlsafe(32)

    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO user_sessions (
                    session_id, user_id, access_token_enc, refresh_token_enc, token_expires_at
                )
                VALUES (%s, %s, %s, %s, %s)
                """,
                (
                    session_id,
                    user_id,
                    _encrypt(settings, access_token),
                    _encrypt(settings, refresh_token) if refresh_token else None,
                    expires_at,
                ),
            )
        conn.commit()

    return UserSession(
        session_id=session_id,
        user_id=user_id,
        access_token=access_token,
        refresh_token=refresh_token,
        token_expires_at=expires_at,
    )


def get_session(settings: Settings, session_id: str | None) -> UserSession | None:
    if not session_id:
        return None
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT session_id, user_id, access_token_enc, refresh_token_enc, token_expires_at
                FROM user_sessions
                WHERE session_id = %s
                """,
                (session_id,),
            )
            row = cur.fetchone()
    if not row:
        return None
    return UserSession(
        session_id=row[0],
        user_id=row[1],
        access_token=_decrypt(settings, row[2]),
        refresh_token=_decrypt(settings, row[3]) if row[3] else None,
        token_expires_at=row[4],
    )


def delete_session(settings: Settings, session_id: str | None) -> None:
    if not session_id:
        return
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM user_sessions WHERE session_id = %s", (session_id,))
        conn.commit()


def refresh_access_token(settings: Settings, session: UserSession) -> UserSession:
    if not session.refresh_token:
        raise AuthError("No refresh token available. Please log in again.")
    client_id = get_or_register_client_id(settings)
    resp = httpx.post(
        f"{settings.swiggy_auth_base}/token",
        json={
            "grant_type": "refresh_token",
            "refresh_token": session.refresh_token,
            "client_id": client_id,
        },
        timeout=15.0,
    )
    if resp.status_code != 200:
        raise AuthError(f"Token refresh failed ({resp.status_code}). Please log in again.")
    data = resp.json()
    new_access = data.get("access_token")
    if not new_access:
        raise AuthError("Token refresh returned no access_token.")
    new_refresh = data.get("refresh_token") or session.refresh_token
    expires_in = data.get("expires_in")
    expires_at = (
        datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))
        if expires_in
        else None
    )

    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE user_sessions
                SET access_token_enc = %s,
                    refresh_token_enc = %s,
                    token_expires_at = %s,
                    updated_at = now()
                WHERE session_id = %s
                """,
                (
                    _encrypt(settings, new_access),
                    _encrypt(settings, new_refresh) if new_refresh else None,
                    expires_at,
                    session.session_id,
                ),
            )
        conn.commit()

    return UserSession(
        session_id=session.session_id,
        user_id=session.user_id,
        access_token=new_access,
        refresh_token=new_refresh,
        token_expires_at=expires_at,
    )
