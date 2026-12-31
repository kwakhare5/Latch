# TASKS.md — Active Implementation Checklist

Strictly ordered, simplest-first phases for Latch v1.
Work top-to-bottom: finish and verify each task before marking `[x]`.

---

## Phase 1 — Foundation (Done for Stub Development)
**Goal:** Local Postgres 16 running, `schema.sql` frozen and applied, OAuth + read-only Dineout scaffolded.

- [x] **Task 1.1:** Create `requirements.txt`, `docker-compose.yml` (Postgres 16 on port `5433`; removed later in `cd79977` once Render went live), `.env.example`, and frozen `schema.sql` (`actions` + `user_sessions` + `oauth_clients` + partial unique index).
  - _Verification:_ `latch-postgres` runs and `schema.sql` applies with exit code 0.
- [x] **Task 1.2:** Build `app/config.py`, `app/auth.py` (OAuth 2.1 + PKCE S256), read-only `app/adapters/dineout.py`, and minimal `app/main.py`.
  - _Verification:_ `app.main` imports cleanly; Swiggy login works (valid unexpired `HS256` JWT stored encrypted). Live tool calls blocked upstream (`403 text/html`, `server: AmazonS3` on Swiggy side).

---

## Phase 2 — Core Free Guard & Proof Engine (Stub Mode)
**Goal:** Provider-neutral adapter contract, in-process Stub, Postgres Ledger/DB layer, free-booking Guard, and proof tests **T1–T4, T8, T9**.

- [x] **Task 2.1:** Add `ADAPTER_MODE` (`stub` | `dineout`, default `stub`, no silent fallback) to `app/config.py`, create `app/adapters/base.py` (`BookingAdapter` protocol + normalized `Confirmed`/`Failed`/`Unknown`/`RateLimited` results + neutral `place_booking`/`start_cart` methods), and build in-process `app/adapters/stub.py` (fake restaurants, call counter, fault injection).
  - _Verification:_ Unit check confirms `StubAdapter` counts calls and injects timeout/cancel/error faults.
- [x] **Task 2.2:** Build `app/db.py` (`psycopg` v3 parameterized SQL, write-ahead `pending` insert, atomic claim, startup `pending` → `unknown` recovery, SQL proof metrics).
  - _Verification:_ DB check against `latch-postgres` confirms write, duplicate-active-intent block, and boot recovery.
- [x] **Task 2.3:** Build free-booking `app/guard.py` (single gate calling `.place_booking`, normalized intent fingerprint, fresh retry only after proven `failed`) and `tests/test_guard_proof.py` covering **T1–T4, T8, T9**.
  - _Verification:_ `python -m pytest tests/test_guard_proof.py -v` passes (`9 passed in 0.57s`). T9 enforces: `.place_booking`/`.start_cart` only in `app/guard.py`; raw `"book_table"`/`"create_cart"` only in `app/adapters/dineout.py`.

---

## Phase 3 — Working 3-View Web App & Settler (Stub Mode)
**Goal:** Complete offline-working website on `localhost:8000` using `demo_user` (zero login wall in `stub` mode).

- [x] **Task 3.1:** Build `app/settler.py` (in-process backoff `10s → 30s → 1m → 2m`, max 7 checks, `429 Retry-After` handling, `needs_human` flagging, manual Check Status handler).
  - _Verification:_ Stub `unknown` rows with `orderId` settle cleanly without calling `place_booking`.
- [x] **Task 3.2:** Split FastAPI JSON API routes (`app/api/{deps,auth,booking,ledger,proof}.py`) and build the Next.js UI in `web/` (`/` with inline live 3-tab demo locked to `StubAdapter`, `/book` with `demo_user` in `stub` mode, `/ledger` — 0 provider calls on load with read-only **Check status**, `/demo` redirecting to `/#demo`).
  - _Verification:_ Legacy Jinja2 HTML UI removed; `pytest -v` passed (`13 passed`) and `cd web; npm run build` passes (latest frontend commit `9267bad`).

---

## Phase 4 — Paid UPI Orchestration (Stub Mode)
**Goal:** Full 6-step Paid UPI chain proven by **T5–T7**.

- [x] **Task 4.1:** Add `start_cart` → `get_payment_options` → `place_booking(UPI)` (save `paasId` in `last_response`) → `check_payment_status(order_id, paas_id)` → `finalize_order(order_id, paas_id)` → `get_booking_status` to `base.py`, `guard.py`, and `stub.py`; wire backend `POST /api/book` for paid slots and UI *Awaiting payment* badge (paid slots remain disabled in `/book` until live access clears); extend T9 to lock `.finalize_order` and raw `"confirm_order"`, and add proof tests **T5–T7**.
  - _Verification:_ `python -m pytest -v` passes **19 passed in 5.00s** (T1–T9 + Settler + Web API) and `cd web; npm run build` passes.

---

## Phase 5 — Built-in Gemini Chat (Deferred to v2)
**Goal:** Manual booking only for v1. Natural-language booking chat via `guard.py` is deferred to v2.

- [ ] **Task 5.1 (Deferred to v2):** Add `app/llm.py` (Gemini tool-calling via `google-genai`, calling `guard.py` only) and wire the Chat panel into View 1 (graceful disabled message when `GEMINI_API_KEY` is empty).

---

## Phase 6 — Live Swiggy Swap & Production Launch
**Goal:** Swap `ADAPTER_MODE=dineout` once Swiggy clears the `403` (zero rewrite of `guard.py`/`db.py`/`settler.py`/UI).

- [x] **Task 6.1:** Fix `refresh_access_token` in `app/auth.py` to send `json={...}` instead of form-encoded `data={...}` per Swiggy's `authenticate.md`.
- [ ] **Task 6.2:** Implement `BookingAdapter` write methods in `app/adapters/dineout.py` (done; current full suite `29 passed`) and verify 1 real ₹0 free booking on `localhost:8000` (blocked: `2026-12-29` authenticated read-only `tools/list` probe returned `403 text/html`, `server: AmazonS3`).
- [ ] **Task 6.3:** Record 2–3 minute demo video and submit at `mcp.swiggy.com/builders/access`.
- [ ] **Task 6.4:** Verify frozen `schema.sql` on Neon Postgres and confirm Render env keys (`DATABASE_URL`, `ADAPTER_MODE`, `ALLOWED_ORIGINS`, `PYTHON_VERSION` already set; add `TOKEN_ENCRYPTION_KEY` and `SWIGGY_REDIRECT_URI` when switching to `dineout`) — only with explicit user approval.
- [x] **Task 6.5:** Add deterministic Stub Mode benchmark suite (`scripts/benchmark.py`), enforce per-user `/api/ledger` isolation + HTTPS `secure=True` session cookie (`8973cd5`), add sticky **Sandbox mode** notice bar (`340ebc2`), and complete dead-code/doc cleanup (`1000aad`).
  - _Verification:_ `python -m pytest -v` passes **29 passed**, `python scripts/benchmark.py --cleanup` passes all 3 workloads, and `cd web; npm run build` passes.
