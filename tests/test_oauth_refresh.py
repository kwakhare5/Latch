"""Targeted tests for OAuth token refresh JSON contract (Ticket 01)."""

from datetime import datetime, timezone
from unittest.mock import MagicMock

import httpx
import pytest

from app import auth
from app.config import Settings


def _settings() -> Settings:
    return Settings(
        database_url="postgresql://stub:stub@localhost:5433/latch",
        adapter_mode="dineout",
        token_encryption_key="AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        swiggy_redirect_uri="http://localhost:8000/auth/callback",
        swiggy_auth_base="https://mcp.swiggy.com/auth",
    )


def _session() -> auth.UserSession:
    return auth.UserSession(
        session_id="sess-1",
        user_id="user-1",
        access_token="old-access-secret",
        refresh_token="old-refresh-secret",
        token_expires_at=datetime.now(timezone.utc),
    )


def test_refresh_access_token_sends_json_payload(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict = {}

    def fake_post(url: str, **kwargs) -> httpx.Response:
        captured["url"] = url
        captured["kwargs"] = kwargs
        return httpx.Response(
            200,
            json={
                "access_token": "new-access-token",
                "refresh_token": "new-refresh-token",
                "expires_in": 3600,
            },
        )

    fake_cursor = MagicMock()
    fake_conn = MagicMock()
    fake_conn.__enter__.return_value = fake_conn
    fake_conn.cursor.return_value.__enter__.return_value = fake_cursor

    monkeypatch.setattr(auth, "get_or_register_client_id", lambda _s: "client-123")
    monkeypatch.setattr(auth.httpx, "post", fake_post)
    monkeypatch.setattr(auth.psycopg, "connect", lambda _url: fake_conn)

    updated = auth.refresh_access_token(_settings(), _session())

    assert captured["url"] == "https://mcp.swiggy.com/auth/token"
    assert "data" not in captured["kwargs"]
    assert captured["kwargs"]["json"] == {
        "grant_type": "refresh_token",
        "refresh_token": "old-refresh-secret",
        "client_id": "client-123",
    }
    assert updated.access_token == "new-access-token"
    assert updated.refresh_token == "new-refresh-token"


def test_refresh_access_token_non_200_hides_secrets(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake_post(_url: str, **_kwargs) -> httpx.Response:
        return httpx.Response(401, json={"error": "invalid_grant"})

    monkeypatch.setattr(auth, "get_or_register_client_id", lambda _s: "client-123")
    monkeypatch.setattr(auth.httpx, "post", fake_post)

    with pytest.raises(auth.AuthError, match="401") as exc_info:
        auth.refresh_access_token(_settings(), _session())

    msg = str(exc_info.value)
    assert "old-access-secret" not in msg
    assert "old-refresh-secret" not in msg


def test_refresh_access_token_missing_access_token_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake_post(_url: str, **_kwargs) -> httpx.Response:
        return httpx.Response(200, json={"expires_in": 3600})

    monkeypatch.setattr(auth, "get_or_register_client_id", lambda _s: "client-123")
    monkeypatch.setattr(auth.httpx, "post", fake_post)

    with pytest.raises(auth.AuthError, match="no access_token"):
        auth.refresh_access_token(_settings(), _session())
