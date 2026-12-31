# AGENTS.md - Latch

Global rules: follow `C:\Users\kwakh\.agents\AGENTS.md` first. This file adds project facts and stricter constraints only; do not repeat global rules here.

## What this is
- Latch puts an exactly-once **Guard**, permanent **Ledger**, and automatic **Settler** in front of Swiggy Dineout MCP (free + paid UPI) for a single user (manual booking only in v1).
- Out of scope (v1): built-in Gemini chat (v2), Swiggy Scenes (v2), external MCP server exposure, cancel/reschedule/refunds, Redis/Celery/microservices.

## Stack and commands
- Stack: Python 3.12 (`FastAPI`, `FastMCP`, `psycopg` v3, `cryptography`), Postgres 16 (local container on `5433`, Neon in prod), Next.js (App Router + Tailwind + Literata + Inter) in `web/`.
- Install: `pip install -r requirements.txt` and `cd web; npm install`
- Dev server: `uvicorn app.main:app --reload --port 8000` (backend port `8000`) and `cd web; npm run dev` (frontend port `3000`)
- Test: `pytest`
- Database: `docker start latch-postgres` (local Postgres 16 container on port `5433`; Neon in prod). `ensure_schema()` applies `schema.sql` automatically on startup.
- Env vars needed (names only, no secrets): `DATABASE_URL`, `TOKEN_ENCRYPTION_KEY`, `SWIGGY_REDIRECT_URI`, `ADAPTER_MODE` (`stub` | `dineout`, default `stub`), `ALLOWED_ORIGINS`

## Specialist skills
- Load from `C:\Users\kwakh\.agents\docs\skill-index.md` -> `C:\Users\kwakh\.agents\library\` only when needed.
- Missing capability: check `C:\Users\kwakh\.agents\skills\`, then `C:\Users\kwakh\.agents\docs\skill-index.md`. Ask before installing anything.

## Project rules and invariants
- **Copy style:** Simple, YC-style copy everywhere (all pages, whole project): use short, plain sentences and limited words so any visitor understands it in seconds. No unnecessary jargon, model names, internal flags, or dense technical terms unless essential.
- **Single gate:** No code outside `app/guard.py` may call `.place_booking`, `.start_cart`, or `.finalize_order`, and raw `"book_table"`, `"create_cart"`, or `"confirm_order"` strings may only appear inside `app/adapters/dineout.py` (enforced by automated grep test T9).
- **No silent fallback:** If `ADAPTER_MODE=dineout` fails, fail loud; never fall back to `StubAdapter`. Demo buttons always target `StubAdapter`.
- **Write before call:** Commit `pending` row in Postgres *before* any external booking or cart call.
- **Active-intent uniqueness:** `UNIQUE (idempotency_key)` + partial unique index on `(user_id, adapter, tool_name, request_fingerprint) WHERE status IN ('pending', 'unknown', 'confirmed')`. Fresh retry allowed only after proven `failed`.
- **Crash recovery:** On startup, mark every leftover `pending` row as `unknown`. Never auto-retry `unknown`, timeouts, 5xx, or post-`401` booking calls.
- **Secrets:** Never log or expose Swiggy tokens, phone numbers, raw stack traces, or other users' order IDs. Fail loud on missing required env vars.
- **Migrations:** Plain SQL in `schema.sql` (`psycopg` v3); no ORM/Alembic.

## Verification
- Automated checks: `pytest` (29 tests: T1–T9, Settler, OAuth refresh, Dineout normalization, ledger user isolation + HTTPS cookie on local Postgres + stub adapter) and `python scripts/benchmark.py --cleanup`.
- Exercise changed behavior directly and report exact commands and output.

## Project stops
- Never run a real paid UPI booking against Swiggy.
- Never run a real Swiggy booking (even ₹0 free) without explicit user approval.
- Never swap to or modify the production Neon DB, push, or deploy without explicit user approval.

## Folder map and doc map
- `app/`: FastAPI backend (`main.py`, `api/`, `auth.py`, `db.py`, `guard.py`, `settler.py`, `adapters/`)
- `web/`: Next.js frontend (`app/`, `components/`, `lib/`)
- `tests/`: Proof tests T1–T9 + unit/security tests (`test_guard_proof.py`, `test_paid_upi_proof.py`, `test_settler_and_web.py`, `test_oauth_refresh.py`, `test_dineout_adapter.py`)
- `scripts/`: Deterministic Stub Mode benchmark suite (`benchmark.py`)
- `docs/adr/`: Architectural Decision Records (`0001`, `0002`, `0003`)
- `.scratch/phase-6-live-swiggy/`: Active feature spec and ticket tracker
- Docs present: `README.md`, `PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`, `GLOSSARY.md`, `TASKS.md`, `JOURNAL.md`, `docs/adr/`
