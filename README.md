<p align="center">
  <img src="web/app/icon.svg" alt="Latch logo" width="80" height="80">
</p>

<h1 align="center">Latch</h1>

<p align="center"><b>Safe bookings and permanent history for Swiggy Dineout MCP.</b></p>

<p align="center">
  <a href="https://latchh.vercel.app"><img src="https://img.shields.io/badge/Demo-latchh.vercel.app-000000?style=flat-square" alt="Demo"></a>
  <a href="https://latch-backend-0xwe.onrender.com/health"><img src="https://img.shields.io/badge/API-Render-46E3B7?style=flat-square&logo=render&logoColor=black" alt="API"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js%2016-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React%2019-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Python%203.12-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/FastMCP-141413?style=flat-square" alt="FastMCP">
  <img src="https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel">
  <img src="https://img.shields.io/badge/Render-46E3B7?style=flat-square&logo=render&logoColor=black" alt="Render">
</p>

## What it does

- **Lock before calling:** Saves every booking attempt before sending the request.
- **Block double-taps:** One table intent allows at most one booking call, even on concurrent clicks.
- **Never retry blindly:** Timeouts and restarts recover as **Checking** and verify via read-only status checks.
- **Permanent Bookings history:** Saved in the database so loading `/ledger` makes zero Swiggy calls.
- **Free + paid UPI ready:** Holds paid deals at **Awaiting payment** and confirms only after UPI reports success.
- **Live-mode security:** `/api/ledger` requires login and isolates rows by `user_id`; session cookies set `secure=True` on HTTPS.
- **Sandbox notice:** Top bar clearly notes sandbox mode while Swiggy production access is pending.

## Architecture

```mermaid
flowchart LR
    U[User] --> FE[Next.js<br/>Vercel]
    FE --> API[FastAPI Guard<br/>Render]
    API --> DB[(PostgreSQL<br/>actions & sessions)]
    API --> DEMO[Demo Adapter<br/>stub mode]
    API --> SW[Swiggy Dineout MCP<br/>OAuth 2.1 + PKCE]
```

## Rules

See [AGENTS.md](AGENTS.md) for full project rules. Key invariants: single write gate (`app/guard.py`), write-ahead locking before any external call, per-user `/api/ledger` isolation + HTTPS `secure=True` session cookies in live mode, no silent fallback, and no fake cancels (Swiggy Dineout Help: `080-67466729`).

## Status

| Area | State |
|---|---|
| Phase 1 — Foundation, schema, and OAuth 2.1 + PKCE | Done |
| Phase 2 — Adapter contract, stub mode, ledger DB, guard (`T1–T4, T8, T9`) | Done |
| Phase 3 — Settler loop, Next.js UI (`/`, `/book`, `/ledger`), inline demo | Done |
| Phase 4 — Paid UPI chain (`T5–T7`, extended `T9`) | Done |
| Phase 5 — Built-in Gemini chat | Deferred to v2 |
| Phase 6 — Live Swiggy code, benchmarks, security locks (`29/29` tests green; live calls blocked on upstream `403 AmazonS3`) | In progress |

## Run it

```powershell
# Backend
pip install -r requirements.txt
# Start existing local Postgres (first time: docker run -d --name latch-postgres -e POSTGRES_USER=latch -e POSTGRES_PASSWORD=latch -e POSTGRES_DB=latch -p 5433:5432 postgres:16)
docker start latch-postgres
uvicorn app.main:app --reload --port 8000

# Frontend
cd web
npm install
npm run dev
```

`ensure_schema()` applies `schema.sql` automatically on startup.

Required env vars (names only; see [.env.example](.env.example)):
`DATABASE_URL`, `TOKEN_ENCRYPTION_KEY`, `SWIGGY_REDIRECT_URI`, `ADAPTER_MODE` (`stub` | `dineout`), `ALLOWED_ORIGINS`.

## Benchmarks (Stub Mode)

Measured with `python scripts/benchmark.py --cleanup` on local Postgres 16 + `StubAdapter` (commit `e7963a0`, `run_id=bff36e54`). Live Swiggy latency is not yet measured due to upstream `403`.

| Workload | Result |
|---|---|
| Concurrency storm (50 parallel, same Intent) | `1` booking call, `49` duplicates blocked, `0` double-bookings, p50 `12.26 ms`, p95 `13.51 ms` |
| Fault mix (100 Intents: 40 ok, 20 timeout+id, 15 timeout-no-id, 8 rate-limit, 7 failed, 10 crash) | `60` confirmed (incl. `20` settled), `33` unknown (`33` `needs_human`), `7` failed, `0` blind retries, settle p50 `22.5 ms` / p95 `23.96 ms` |
| Paid UPI gate (25 Intents) | `25/25` held Awaiting payment, `0` premature confirms, `12/12` confirmed after payment |

## Tests

```powershell
python -m pytest -v

cd web
npm run build
```

Covers **29 tests** (`T1–T9`, Settler backoff, OAuth JSON refresh, Dineout normalization, and ledger user isolation + HTTPS cookie).

## Docs

[PRD.md](PRD.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md) · [TASKS.md](TASKS.md) · [JOURNAL.md](JOURNAL.md) · `docs/adr/`
