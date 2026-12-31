# ARCHITECTURE.md — Technical Blueprint

Load on demand for structural changes or onboarding — not every session.

---

## System overview
```text
User (Manual Web UI)
        │
        ▼
┌──────────────────────────────────────────┐
│               Latch System               │
│                                          │
│  1. Entry Subsystem   (Web, Auth)        │
│  2. Safety Subsystem  (Lock, Gate, UPI)  │
│  3. Ledger Subsystem  (History, Metrics) │
│  4. Recovery Subsystem (Settler, Human)  │
│  5. Swiggy Bridge     (Dineout / Stub)   │
└──────────────────────────────────────────┘
        │                        │
        ▼                        ▼
  Postgres 16             Swiggy Dineout MCP
(local / Neon)          (in-process StubAdapter)
```

## Subsystems and modules
| Subsystem | Module / File | Owns | Boundary / Interface |
|---|---|---|---|
| Entry | `app/main.py`, `app/api/`, `web/` | FastAPI JSON API routers (`auth`, `booking`, `ledger`, `proof`) + Next.js App Router UI (`demo_user` in `stub` mode) | HTTP (local `8000`/`3000`; prod Render + Vercel) |
| Entry | `app/auth.py` | Swiggy OAuth 2.1 + PKCE, JSON `refresh_access_token` helper (unit-tested, not auto-wired yet), encrypted session tokens (`dineout` mode only) | `/auth/login`, `/auth/callback`, `/auth/logout`, `user_sessions` |
| Safety | `app/guard.py` | Intent fingerprint, idempotency lock, atomic claim, single gate (`.place_booking` / `.start_cart` / `.finalize_order`), free & paid UPI step order | Python function boundary (enforced by T9 grep test) |
| Ledger | `app/db.py`, `schema.sql` | Parameterized SQL (`psycopg` v3), `actions` CRUD, boot recovery, SQL proof metrics | Postgres 16 |
| Recovery | `app/settler.py` | Backoff polling (`10s → 30s → 1m → 2m`, max 7 checks), `429 Retry-After`, `needs_human` flag, manual Check Status | In-process loop (`stub` mode only for now) |
| Swiggy Bridge | `app/adapters/base.py` | Shared `BookingAdapter` protocol + normalized results (`Confirmed`, `Failed`, `Unknown`, `RateLimited`) | Provider-neutral interface |
| Swiggy Bridge | `app/adapters/dineout.py` | Real Swiggy Dineout MCP client (`mcp.swiggy.com/dineout`); sole owner of raw `"book_table"`, `"create_cart"`, `"confirm_order"` strings | FastMCP client |
| Swiggy Bridge | `app/adapters/stub.py` | In-process fault-injecting test adapter (double-tap, timeout, cancel, crash) | `BookingAdapter` |

## Data and storage
- **Primary store:** Postgres 16 (local `latch-postgres` container on port `5433`; Neon via `DATABASE_URL` in prod).
- **Hosting:** Render (`latch-backend` FastAPI service) + Vercel (`web/` Next.js frontend).
- **Schema / source of truth:** `schema.sql` (plain SQL via `psycopg` v3; no ORM/Alembic).
- **Tables:**
  - `actions`: permanent booking attempt history (`status`, `idempotency_key`, `request_fingerprint`, `vendor_order_id`, `cart_key`, `amount_inr`, `payment_state`, `check_count`, `needs_human`, `last_response`, `failure_reason`, timestamps).
  - `user_sessions`: `user_id`, session ID, Fernet-encrypted Swiggy access/refresh tokens.
  - `oauth_clients`: persisted Dynamic Client Registration `client_id` per provider and `redirect_uri`.
- **Key invariants:**
  - `UNIQUE (idempotency_key)` on every row.
  - Partial unique index on `(user_id, adapter, tool_name, request_fingerprint) WHERE status IN ('pending', 'unknown', 'confirmed')` (allows fresh retry only after proven `failed`).
  - No deletes from `actions`.
  - Startup marks every leftover `pending` row as `unknown`.

## External dependencies and env vars
- **Services:**
  - Swiggy Dineout MCP (`mcp.swiggy.com/dineout`) — OAuth 2.1 + PKCE, restaurant search, slots, bookings, UPI status.
  - Postgres 16 — local `latch-postgres` container on `5433`, Neon in prod.
- **Security rules (live mode):** `GET /api/ledger` and `POST /api/ledger/{id}/check` require login and scope rows strictly to `session.user_id`; `latch_session` sets `secure=True` whenever `SWIGGY_REDIRECT_URI` starts with `https://`.
- **Env var names only (never values):** `DATABASE_URL`, `TOKEN_ENCRYPTION_KEY`, `SWIGGY_REDIRECT_URI`, `ADAPTER_MODE` (`stub` | `dineout`; default `stub`, no silent fallback), `ALLOWED_ORIGINS`

## Key flows
### Free booking (₹0)
1. **Entry:** User requests booking manually.
2. **Safety (Lock):** Normalize intent, check/insert `pending` row (`payment_state = not_needed`) in **Ledger** *before* network call. Duplicate active intent → return existing row.
3. **Safety (Gate):** Call `place_booking` (mapped to `book_table` inside `DineoutAdapter`) via **Swiggy Bridge**.
4. **Ledger update:** `confirmed` (with `orderId`), `failed` (proven nothing booked), or `unknown` (timeout/crash/5xx/post-`401`).
5. **Recovery:** **Settler** checks `unknown` rows with `get_booking_status(orderId)` only; missing `orderId` → `needs_human = true`.

### Paid UPI booking
1. **Entry:** User selects paid deal manually.
2. **Safety (Lock):** Save `pending` row (`payment_state = created`) in **Ledger**.
3. **Safety (Gate):** `start_cart` (save `cart_key`) → `get_payment_options` (require `UPI`) → `place_booking(paymentMethod="UPI", cartKey=...)` → save `vendor_order_id` + `paasId` (and polling bounds in `last_response`) → mark `status = unknown`, `payment_state = pending`.
4. **External:** User completes payment in Swiggy's own UPI flow.
5. **Recovery:** **Settler** polls `check_payment_status(order_id, paas_id)`. On `success`: call `finalize_order(order_id, paas_id)` (mapped to `confirm_order` inside `DineoutAdapter`) only if `confirmed=false` (never auto-retry `finalize_order`), then `get_booking_status` → `confirmed` + `paid`. Abandoned/unpaid → call `get_booking_status` and mark `failed` + `abandoned` only if nothing was booked.

## Decisions
- Architectural decisions live in `docs/adr/NNNN-slug.md` (`0001-postgres-write-ahead-guard.md`, `0002-partial-unique-active-intent.md`, `0003-adapter-contract-and-swap.md`).
