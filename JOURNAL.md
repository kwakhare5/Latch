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
