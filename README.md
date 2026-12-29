# Latch

Safe bookings and permanent history for Swiggy Dineout MCP.

Swiggy Dineout MCP has no duplicate check and no booking list. If a request times out or a user double-taps, you risk double-booking or losing the order ID. **Latch** puts a write-ahead guard and permanent booking history in front of it.

## How it works

```mermaid
flowchart LR
    U[User / Web UI] --> G[Latch Guard<br/>FastAPI]
    G --> DB[(Database<br/>actions & sessions)]
    G --> S[Demo Adapter<br/>stub mode]
    G --> SW[Swiggy Dineout MCP<br/>OAuth 2.1 + PKCE]
```

1. **Lock before calling** — saves every booking attempt before calling out.
2. **One call per intent** — blocks double-taps and duplicate retries automatically.
3. **Never retry blindly** — timeouts and restarts recover as *Checking* and verify via read-only status checks.

## Features

- **Inline live demo (`/#demo`):** Run *Double-tap*, *Timeout*, and *Crash recovery* safely in demo mode.
- **Bookings (`/ledger`):** Permanent history of every attempt (zero Swiggy calls on load) with read-only **Check status**.
- **Book a table (`/book`):** Manual free table booking (paid UPI slots locked until live testing).
- **Proof suite (`T1–T9`):** Enforces single-gate writes, raw tool isolation, crash recovery, and paid UPI state order.

## Stack

- **Backend:** Python 3.12, FastAPI, FastMCP, `psycopg` v3, `cryptography`
- **Database:** Postgres 16 (local container on `5433`, Neon in production)
- **Frontend:** Next.js App Router, Tailwind CSS, Literata & Inter (`web/`)
- **Hosting:** Vercel (`web/`) + Render (`latch-backend`)

## Quick start

```bash
# Backend
pip install -r requirements.txt
docker start latch-postgres
uvicorn app.main:app --reload --port 8000

# Frontend
cd web
npm install
npm run dev
```

`ensure_schema()` applies `schema.sql` automatically on startup. Copy `.env.example` to `.env` before running:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `TOKEN_ENCRYPTION_KEY` | Fernet key for encrypted Swiggy OAuth tokens |
| `SWIGGY_REDIRECT_URI` | OAuth callback URL |
| `ADAPTER_MODE` | `stub` (default) or `dineout` (no silent fallback) |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins |

## Tests

```bash
python -m pytest -v
```

Runs **28 tests** covering double-taps, timeouts, stale retries, paid UPI ordering, crash recovery, Settler backoff, OAuth JSON refresh, Dineout normalization, and the **T9** single-gate grep check.

## Project status

- **Demo mode:** Live on Vercel + Render (`ADAPTER_MODE=stub`).
- **Live Swiggy access:** OAuth works; authenticated `POST /dineout` (`tools/list`) still returns `403` (`server: AmazonS3`) pending Swiggy Builders Club access approval.

## Docs

- [PRD.md](PRD.md) — product overview and flows
- [ARCHITECTURE.md](ARCHITECTURE.md) — subsystems and data model
- [DESIGN.md](DESIGN.md) — Light Muesli UI tokens
- [GLOSSARY.md](GLOSSARY.md) — shared terminology
- [TASKS.md](TASKS.md) — phased checklist
- [JOURNAL.md](JOURNAL.md) — engineering log
- [docs/adr/](docs/adr/) — architecture decision records

## Support

Latch does not fake cancellations (not supported by Swiggy MCP). Cancel bookings in the Swiggy app or call `080-67466729`.
