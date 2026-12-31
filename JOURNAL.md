# JOURNAL.md — Work & Evidence Log

Chronological record of meaningful engineering changes and verification evidence. Record facts, not marketing copy.

---

## 2026-12-26 — Project docs, architecture, and 4-phase plan locked
- **Problem:** Needed agreed backend design, domain terms, and build phases before writing code.
- **Change:** Locked design decisions via `/grill-with-docs` (Docker Postgres 16 → Neon, `psycopg` v3 plain SQL, `user_sessions` encrypted tokens, partial unique active-intent index, boot crash recovery, Gemini chat, v1 web-only). Imported and filled `AGENTS.md`, `ARCHITECTURE.md`, `DESIGN.md`, `TASKS.md`, `GLOSSARY.md`, and ADRs `0001`–`0002`.
- **Proof:** `PRD.md` kept focused on product idea; phases live in `TASKS.md`. Env checked: `Python 3.12.10`, `Docker 29.9.3`, no native `psql`.

## 2026-12-26 — M0 scaffold, Postgres 16, and read-only Dineout app ready
- **Problem:** Host port `5432` was used by `gfp-postgres`, and `fastmcp` bumped `starlette` to `1.11.2`, breaking `fastapi 0.115.6`.
- **Change:** Mapped `latch-postgres` to `5433:5432`, applied `schema.sql`, upgraded `fastapi` to `0.168.5`, and built `app/config.py`, `app/auth.py`, `app/adapters/dineout.py`, and minimal `app/main.py` (read-only).
- **Proof:** `schema.sql` created `actions`, `oauth_clients`, `user_sessions` + 7 indexes; `GET /health` returned `200 {'ok': True, 'phase': 'm0'}`, `GET /` returned `200 True`, grep for `book_table|create_cart` in `app/` returned `0`.

## 2026-12-27 — Re-verified Swiggy 403 and locked Stub-first adapter design
- **Problem:** Needed to verify whether Swiggy's `403` was real and plan a clean, simplest-first build that swaps cleanly to Swiggy later.
- **Change:** Ran `/grill-with-docs` (Q1–Q10). Locked `BookingAdapter` protocol (`app/adapters/base.py`), `ADAPTER_MODE=stub|dineout`, in-process `StubAdapter`, `demo_user` in `stub` mode, frozen `schema.sql`, no silent fallback, Stub-locked demo buttons, refined T9 rule, and 6 simplest-first phases. Updated `GLOSSARY.md`, `ARCHITECTURE.md`, `TASKS.md`, `AGENTS.md`, `.scratch/latch-v1/spec.md`, and added `docs/adr/0003-adapter-contract-and-swap.md`.
- **Proof:** Unauthenticated `POST /dineout` → `401 application/json` (`Authentication required`); fake Bearer → `401 application/json` (`Incorrect alg in MCP JWT`); valid unexpired `HS256` JWT from `user_sessions` → `403 text/html`, `server: AmazonS3`. `latch-postgres` started and verified (`actions`, `oauth_clients`, `user_sessions` present).

## 2026-12-27 — Phase 2 complete: Adapter contract, Stub, Ledger DB, free Guard & T1–T4, T8, T9
- **Problem:** Needed the provider-neutral adapter contract, in-process stub, sync Postgres Ledger layer, free-booking Guard, and automated proof tests before building the UI/Settler.
- **Change:** Updated `app/config.py` (strict `ADAPTER_MODE=stub|dineout`), added `app/adapters/base.py`, `app/adapters/stub.py`, `app/db.py`, `app/guard.py`, and `tests/test_guard_proof.py`. Wrote Phase 2 spec and tickets under `.scratch/phase-2-core-guard/`.
- **Proof:** `python -m pytest tests/test_guard_proof.py -v` → `9 passed in 0.57s` against running `latch-postgres` (note: bare `pytest` missed `cwd` on `sys.path`).

## 2026-12-27 — Phase 3 complete: Settler, 3-view web app & repeatable Stub demos
- **Problem:** Needed automatic `unknown` recovery, the 3 plain HTML/CSS views, SQL + session proof metrics, and repeatable Stub-locked fault demos without changing `schema.sql`.
- **Change:** Added `app/settler.py`, extended `app/db.py` (`list_settler_candidates`, `median_settle_seconds`, `failures_by_tool`), replaced `app/main.py` with FastAPI `lifespan` (boot recovery + Settler loop + shared `StubAdapter`) and PRG routes (`/`, `/ledger`, `/proof`), added `app/templates/` + `app/static/styles.css`, `pytest.ini`, and `tests/test_settler_and_web.py`.
- **Proof:** `pytest -v` → `13 passed in 3.41s` (T1–T4, T8, T9 + Settler backoff/Retry-After/3-error `needs_human` + extended metrics + all 3 views + manual Check Status + 3 repeatable demo buttons).

## 2026-12-28 — Phase 4 complete: Paid UPI flow (T5–T7, T9)
- **Change:** Added `start_cart` → `get_payment_options` → `place_booking(UPI)` → `check_payment_status` → `finalize_order` → `get_booking_status` across `base.py`, `guard.py`, and `stub.py`, plus `Awaiting payment` UI badge. Extended T9 grep gate to `.finalize_order` and raw `"confirm_order"`.
- **Proof:** `python -m pytest -v` passed (T1–T9).

## 2026-12-29 — Next.js migration, copy cleanup, and live Swiggy probe
- **Change:** Replaced legacy Jinja2 UI with Next.js App Router (`web/`), deployed frontend on Vercel and FastAPI backend on Render (`ADAPTER_MODE=stub`), removed `docker-compose.yml` (`cd79977`). Fixed OAuth refresh to send JSON (`app/auth.py`), implemented `DineoutAdapter` write methods (`app/adapters/dineout.py`), unlocked live routes with no silent fallback (`app/api/booking.py`), and aligned all user-facing copy to plain YC style (`09a686a`, `4126b8d`, `d0092f9`, `457bb2a`).
- **Proof:** `python -m pytest -v` → `28 passed in 5.68s`; `cd web; npm run build` → `Compiled successfully in 917ms`. Authenticated read-only probe `POST https://mcp.swiggy.com/dineout` (`tools/list`) still returned `403 text/html`, `server: AmazonS3` (zero booking calls made).

## 2026-12-30 — Stub Mode benchmark suite (`scripts/benchmark.py`)
- **Change:** Added deterministic T9-safe `scripts/benchmark.py` covering a 50-way concurrency storm, 100-intent fault mix, and 25-intent Paid UPI gate against local Postgres 16 (`latch-postgres`) and `StubAdapter`.
- **Proof:** `python scripts/benchmark.py --cleanup` (`run_id=bff36e54`, commit `e7963a0`):
  - Concurrency storm (50 parallel, same Intent): `1` booking call, `49` duplicates blocked, `0` double-bookings, p50 `12.26 ms`, p95 `13.51 ms`.
  - Fault mix (100 Intents): `60` confirmed (incl. `20` settled), `33` unknown (`33` `needs_human`), `7` failed, `0` blind retries, settle p50 `22.5 ms` / p95 `23.96 ms`.
  - Paid UPI gate (25 Intents): `25/25` held *Awaiting payment*, `0` premature confirms, `12/12` confirmed after payment.
- **T9 check:** `python -m pytest tests/test_guard_proof.py -k test_t9 -v` → `1 passed in 0.13s`.

## 2026-12-31 — Security locks, sandbox framing, and repo cleanup
- **Change:** Locked `GET /api/ledger` and `POST /api/ledger/{id}/check` to `session.user_id` (requiring login in `dineout` mode), enabled `secure=True` on `latch_session` for HTTPS redirect URIs (`8973cd5`), added sticky **Sandbox mode** notice bar, centered navbar tabs, and full-width taller footer (`2b069ca`–`340ebc2`). Cleaned unused frontend exports/CSS, removed duplicate `web/public/logo.svg` and empty `.worktrees/`, fixed `api_demo_double_tap` to return `action`, fixed `.gitignore`, and aligned all project docs.
- **Proof:** Verified `test_ledger_user_isolation_and_https_cookie` + full suite (`29 passed in 4.41s`, preserving all earlier `9`/`13`/`28` log entries above) and `cd web; npm run build` (`Compiled successfully in 726ms`), pushed at `cacba2b`.
