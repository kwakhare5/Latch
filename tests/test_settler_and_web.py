"""Phase 3 tests: Settler, extended SQL proof metrics, and 3-view web app."""

import time
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.adapters.base import BookingRequest
from app.adapters.stub import StubAdapter
from app.config import load_settings
from app.db import (
    get_action,
    get_proof_metrics,
    insert_pending_action,
    list_settler_candidates,
    update_action_outcome,
)
from app.guard import NEUTRAL_BOOK_TOOL, book_free, compute_request_fingerprint
from app.main import DEMO_USER_ID, app
from app.settler import SettlerState, tick_once

DATABASE_URL = load_settings().database_url


def _cleanup_user(user_id: str) -> None:
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM actions WHERE user_id = %s", (user_id,))
        conn.commit()


def _cleanup_ids(action_ids: list[str]) -> None:
    if not action_ids:
        return
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM actions WHERE id = ANY(%s::uuid[])", (action_ids,))
        conn.commit()


@pytest.mark.asyncio
async def test_settler_settles_unknown_with_order_id_and_respects_backoff():
    user_id = f"test-settler-{uuid4().hex[:8]}"
    stub = StubAdapter(default_fault="timeout_with_order")
    state = SettlerState()
    try:
        req = BookingRequest(
            restaurant_id="rest-truffles",
            date="2026-12-28",
            slot_time="19:30",
            guests=2,
        )
        outcome = await book_free(DATABASE_URL, stub, user_id=user_id, request=req)
        assert outcome.action.status == "unknown"
        assert outcome.action.vendor_order_id is not None

        candidates = list_settler_candidates(DATABASE_URL, adapter="stub", user_id=user_id)
        assert any(c.id == outcome.action.id for c in candidates)

        # Before 10s backoff elapses, Settler must not poll.
        early = await tick_once(DATABASE_URL, stub, state, user_id=user_id, now=time.time())
        assert all(r.id != outcome.action.id for r in early)
        assert stub.count_calls("get_booking_status") == 0

        # After backoff elapses, Settler checks read-only and settles to confirmed.
        settled = await tick_once(DATABASE_URL, stub, state, user_id=user_id, now=time.time() + 15.0)
        matched = [r for r in settled if r.id == outcome.action.id]
        assert len(matched) == 1
        assert matched[0].status == "confirmed"
        assert stub.count_calls("place_booking") == 1
        assert stub.count_calls("get_booking_status") == 1
    finally:
        _cleanup_user(user_id)


@pytest.mark.asyncio
async def test_settler_three_rate_limits_flag_needs_human():
    user_id = f"test-settler-rl-{uuid4().hex[:8]}"

    class _AlwaysRateLimitedStub(StubAdapter):
        async def get_booking_status(self, order_id: str):
            from app.adapters.base import RateLimited

            self._record("get_booking_status", {"order_id": order_id})
            return RateLimited(retry_after_s=15, reason="429 Too Many Requests")

    stub = _AlwaysRateLimitedStub(default_fault="timeout_with_order")
    state = SettlerState()
    try:
        req = BookingRequest(
            restaurant_id="rest-toit",
            date="2026-12-28",
            slot_time="20:00",
            guests=4,
        )
        outcome = await book_free(DATABASE_URL, stub, user_id=user_id, request=req)
        action_id = outcome.action.id

        now = time.time() + 20.0
        for attempt in range(3):
            rows = await tick_once(DATABASE_URL, stub, state, user_id=user_id, now=now)
            assert any(r.id == action_id for r in rows)
            current = get_action(DATABASE_URL, action_id)
            assert current is not None
            if attempt < 2:
                assert current.needs_human is False
                # Retry-After (15s) prevents immediate re-check.
                too_soon = await tick_once(DATABASE_URL, stub, state, user_id=user_id, now=now + 5.0)
                assert all(r.id != action_id for r in too_soon)
                now += 150.0
            else:
                assert current.needs_human is True
                assert current.status == "unknown"
    finally:
        _cleanup_user(user_id)


def test_extended_proof_metrics_and_settler_candidates():
    user_id = f"test-metrics-{uuid4().hex[:8]}"
    try:
        fp1 = compute_request_fingerprint("rest-a", "2026-12-28", "19:30", 2)
        a1, _ = insert_pending_action(
            DATABASE_URL,
            user_id=user_id,
            adapter="stub",
            tool_name=NEUTRAL_BOOK_TOOL,
            request_fingerprint=fp1,
            idempotency_key=f"m-{uuid4().hex}",
        )
        update_action_outcome(DATABASE_URL, a1.id, status="failed", failure_reason="no slot")

        fp2 = compute_request_fingerprint("rest-b", "2026-12-28", "20:00", 2)
        a2, _ = insert_pending_action(
            DATABASE_URL,
            user_id=user_id,
            adapter="stub",
            tool_name=NEUTRAL_BOOK_TOOL,
            request_fingerprint=fp2,
            idempotency_key=f"m-{uuid4().hex}",
        )
        update_action_outcome(
            DATABASE_URL,
            a2.id,
            status="unknown",
            vendor_order_id=None,
            needs_human=False,
        )

        # Row without vendor_order_id must not appear in Settler candidates.
        candidates = list_settler_candidates(DATABASE_URL, adapter="stub", user_id=user_id)
        assert all(c.id != a2.id for c in candidates)

        metrics = get_proof_metrics(DATABASE_URL, adapter="stub", user_id=user_id)
        assert metrics["total_actions"] == 2
        assert metrics["failed"] == 1
        assert metrics["unknown"] == 1
        assert metrics["failures_by_tool"] == {NEUTRAL_BOOK_TOOL: 1}
        assert metrics["median_settle_seconds"] is not None
    finally:
        _cleanup_user(user_id)


def test_three_views_booking_manual_check_and_demos():
    created_ids: list[str] = []
    # Snapshot existing demo_user IDs so cleanup only deletes rows created by this test.
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id::text FROM actions WHERE user_id = %s", (DEMO_USER_ID,))
            before_ids = {r[0] for r in cur.fetchall()}

    try:
        with TestClient(app) as client:
            stub: StubAdapter = app.state.stub_adapter
            stub.calls.clear()

            # Overview endpoint loads with metrics and zero adapter calls.
            r0 = client.get("/api/overview")
            assert r0.status_code == 200
            overview = r0.json()
            assert overview["adapter_mode"] == "stub"
            assert "metrics" in overview
            assert len(stub.calls) == 0

            # Restaurants and slots endpoints load with expected fixture data.
            r1 = client.get("/api/restaurants?q=Indiranagar")
            assert r1.status_code == 200
            restaurants_data = r1.json()
            assert restaurants_data["is_authenticated"] is True
            assert any(r["name"] == "Truffles Indiranagar" for r in restaurants_data["restaurants"])

            rs = client.get("/api/restaurants/rest-truffles/slots")
            assert rs.status_code == 200
            slots_data = rs.json()
            assert slots_data["restaurant"]["name"] == "Truffles Indiranagar"
            assert len(slots_data["slots"]) > 0

            # Ledger makes 0 provider calls on load.
            calls_before_ledger = len(stub.calls)
            r2 = client.get("/api/ledger")
            assert r2.status_code == 200
            assert "actions" in r2.json()
            assert len(stub.calls) == calls_before_ledger

            # Proof loads for stub adapter.
            r3 = client.get("/api/proof?adapter=stub")
            assert r3.status_code == 200
            proof_data = r3.json()
            assert proof_data["selected_adapter"] == "stub"
            assert "metrics" in proof_data
            assert "session_stats" in proof_data

            # Paid intents in stub mode invoke book_paid, pause at unknown/pending, and deduplicate repeats.
            unique_date = f"2027-01-{uuid4().int % 28 + 1:02d}"
            unique_slot = f"18:{uuid4().int % 60:02d}"
            rp1 = client.post(
                "/api/book",
                json={
                    "restaurant_id": "rest-truffles",
                    "date": unique_date,
                    "slot_time": "21:00",
                    "guests": 2,
                    "deal_id": "prebook-200",
                    "amount_inr": 200,
                },
            )
            assert rp1.status_code == 200
            rp1_data = rp1.json()
            assert rp1_data["deduplicated"] is False
            assert rp1_data["action"]["status"] == "unknown"
            assert rp1_data["action"]["payment_state"] == "pending"

            rp2 = client.post(
                "/api/book",
                json={
                    "restaurant_id": "rest-truffles",
                    "date": unique_date,
                    "slot_time": "21:00",
                    "guests": 2,
                    "deal_id": "prebook-200",
                    "amount_inr": 200,
                },
            )
            assert rp2.status_code == 200
            rp2_data = rp2.json()
            assert rp2_data["deduplicated"] is True
            assert rp2_data["action"]["id"] == rp1_data["action"]["id"]

            # Free booking via /api/book confirms cleanly.
            rb = client.post(
                "/api/book",
                json={
                    "restaurant_id": "rest-truffles",
                    "date": unique_date,
                    "slot_time": unique_slot,
                    "guests": 2,
                },
            )
            assert rb.status_code == 200
            book_data = rb.json()
            assert book_data["deduplicated"] is False
            assert book_data["action"]["status"] == "confirmed"

            # Run each demo endpoint twice to confirm repeatability on StubAdapter.
            for _ in range(2):
                rd = client.post("/api/proof/demo/double-tap")
                assert rd.status_code == 200
                double_tap = rd.json()
                assert double_tap["calls_made"] == 1
                assert double_tap["deduped_count"] == 1
                assert double_tap["action"]["vendor_order_id"] is not None
                assert "1 booking made, 1 duplicate blocked" in double_tap["result"]

                rt = client.post("/api/proof/demo/timeout")
                assert rt.status_code == 200
                timeout_data = rt.json()
                assert timeout_data["action"]["status"] == "unknown"
                assert timeout_data["action"]["vendor_order_id"] is not None
                assert "Marked as checking with no retry" in timeout_data["result"]
                assert timeout_data["action"]["vendor_order_id"] in timeout_data["result"]

                rc = client.post("/api/proof/demo/crash")
                assert rc.status_code == 200
                crash_data = rc.json()
                assert crash_data["action"]["status"] == "unknown"
                assert crash_data["action"]["needs_human"] is True
                assert "interrupted booking(s) as checking (0 extra calls made)" in crash_data["result"]

            # Manual Check Status on a newly created unknown row with orderId settles it.
            with psycopg.connect(DATABASE_URL) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT id::text
                        FROM actions
                        WHERE user_id = %s
                          AND status = 'unknown'
                          AND vendor_order_id IS NOT NULL
                        ORDER BY created_at DESC
                        LIMIT 1
                        """,
                        (DEMO_USER_ID,),
                    )
                    row = cur.fetchone()
                    assert row is not None
                    unknown_id = row[0]

            rc_check = client.post(f"/api/ledger/{unknown_id}/check")
            assert rc_check.status_code == 200
            check_data = rc_check.json()
            assert check_data["action"]["status"] == "confirmed"
            assert check_data["action"]["vendor_order_id"] is not None
            assert check_data["level"] == "confirmed"
    finally:
        with psycopg.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id::text FROM actions WHERE user_id = %s", (DEMO_USER_ID,))
                after_ids = {r[0] for r in cur.fetchall()}
        created_ids = list(after_ids - before_ids)
        _cleanup_ids(created_ids)


def test_ledger_user_isolation_and_https_cookie(monkeypatch) -> None:
    """Verify ledger requires auth in dineout mode, blocks cross-user checks, and sets Secure on HTTPS."""
    import app.api.auth as auth_api
    import app.api.ledger as ledger_api
    from app.api.deps import AdapterContext
    from app.config import Settings

    # Create one action owned by a different user.
    other_action, _ = insert_pending_action(
        DATABASE_URL,
        user_id="other_user_isolation",
        adapter="stub",
        tool_name="place_booking",
        request_fingerprint=f"fp-iso-{uuid4().hex[:8]}",
        idempotency_key=f"idemp-iso-{uuid4().hex[:8]}",
    )
    update_action_outcome(
        DATABASE_URL,
        other_action.id,
        status="unknown",
        vendor_order_id="stub-ord-other",
    )
    try:
        # 1. Stub mode hides another user's action from demo_user.
        with TestClient(app) as client:
            r_list = client.get("/api/ledger")
            assert r_list.status_code == 200
            ids = {a["id"] for a in r_list.json()["actions"]}
            assert str(other_action.id) not in ids

            r_check = client.post(f"/api/ledger/{other_action.id}/check")
            assert r_check.status_code == 404

        # 2. Live (dineout) mode requires sign-in on both ledger endpoints.
        https_settings = Settings(
            database_url=DATABASE_URL,
            adapter_mode="dineout",
            token_encryption_key="x" * 44,
            swiggy_redirect_uri="https://latch-backend-0xwe.onrender.com/auth/callback",
        )
        monkeypatch.setattr(ledger_api, "settings", https_settings)
        monkeypatch.setattr(
            ledger_api,
            "current_user_and_adapter",
            lambda req: AdapterContext(user_id="guest", adapter=None, is_authenticated=False),
        )
        with TestClient(app) as client:
            assert client.get("/api/ledger").status_code == 401
            assert client.post(f"/api/ledger/{other_action.id}/check").status_code == 401

        # 3. HTTPS redirect URI sets Secure flag on session cookie.
        class _FakeSession:
            session_id = "sess-https-test"

        monkeypatch.setattr(auth_api, "settings", https_settings)
        monkeypatch.setattr(auth_api, "complete_login", lambda s, code, state: _FakeSession())
        with TestClient(app) as client:
            cb = client.get("/auth/callback?code=abc&state=xyz", follow_redirects=False)
            assert cb.status_code == 302
            set_cookie = cb.headers.get("set-cookie", "").lower()
            assert "latch_session=sess-https-test" in set_cookie
            assert "httponly" in set_cookie
            assert "secure" in set_cookie
    finally:
        _cleanup_ids([str(other_action.id)])
