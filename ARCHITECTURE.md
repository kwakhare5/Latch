# ARCHITECTURE.md — Technical Blueprint

Load on demand for structural changes or onboarding — not every session.

---

## System overview
```text
User / Gemini Chat
        │
        ▼
┌──────────────────────────────────────────┐
│               Latch System               │
│                                          │
│  1. Entry Subsystem   (Web, Chat, Auth)  │
│  2. Safety Subsystem  (Lock, Gate, UPI)  │
│  3. Ledger Subsystem  (History, Metrics) │
│  4. Recovery Subsystem (Settler, Human)  │
│  5. Swiggy Bridge     (Dineout / Stub)   │
└──────────────────────────────────────────┘
        │                        │
        ▼                        ▼
  Postgres 16             Swiggy Dineout MCP
(Docker / Neon)         (or local Stub adapter)
```

## Subsystems and modules
| Subsystem | Module / File | Owns | Boundary / Interface |
|---|---|---|---|
| Entry | `app/main.py`, `app/api/`, `web/` | FastAPI JSON API routers (`auth`, `booking`, `ledger`, `proof`) + Next.js App Router UI (`demo_user` in `stub` mode) | HTTP (`localhost:8000`, `localhost:3000`) |
| Entry | `app/auth.py` | Swiggy OAuth 2.1 + PKCE, single refresh on `401`, encrypted session tokens (`dineout` mode only) | `/auth/login`, `/auth/callback`, `user_sessions` |
| Entry | `app/llm.py` | Gemini API tool-calling for View 1 Chat box | Calls `app/guard.py` only |
| Safety | `app/guard.py` | Intent fingerprint, idempotency lock, atomic claim, single gate (`.place_booking` / `.start_cart` / `.finalize_order`), free & paid UPI step order | Python function boundary (enforced by T9 grep test) |
| Ledger | `app/db.py`, `schema.sql` | Parameterized SQL (`psycopg` v3), `actions` CRUD, boot recovery, SQL proof metrics | Postgres 16 |
| Recovery | `app/settler.py` | Backoff polling (`10s → 30s → 1m → 2m`, max 7 checks), `429 Retry-After`, `needs_human` flag, manual Check Status | In-process FastAPI background loop |
| Swiggy Bridge | `app/adapters/base.py` | Shared `BookingAdapter` protocol + normalized results (`Confirmed`, `Failed`, `Unknown`, `RateLimited`) | Provider-neutral interface |
| Swiggy Bridge | `app/adapters/dineout.py` | Real Swiggy Dineout MCP client (`mcp.swiggy.com/dineout`); sole owner of raw `"book_table"` / `"create_cart"` strings | FastMCP client |
| Swiggy Bridge | `app/adapters/stub.py` | In-process fault-injecting test adapter (double-tap, timeout, cancel, crash) | `BookingAdapter` |

## Data and storage
- **Primary store:** Postgres 16 (Docker Compose locally; Neon via `DATABASE_URL` later).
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
  - Gemini API — View 1 Chat tool-calling.
  - Postgres 16 — Docker Compose locally, Neon in prod.
- **Env var names only (never values):** `DATABASE_URL`, `TOKEN_ENCRYPTION_KEY`, `GEMINI_API_KEY`, `SWIGGY_REDIRECT_URI`, `ADAPTER_MODE` (`stub` | `dineout`; default `stub`, no silent fallback)

## Key flows
### Free booking (₹0)
1. **Entry:** User or Gemini Chat requests booking.
2. **Safety (Lock):** Normalize intent, check/insert `pending` row (`payment_state = not_needed`) in **Ledger** *before* network call. Duplicate active intent → return existing row.
3. **Safety (Gate):** Call `book_table` via **Swiggy Bridge**.
4. **Ledger update:** `confirmed` (with `orderId`), `failed` (proven nothing booked), or `unknown` (timeout/crash/5xx/post-`401`).
5. **Recovery:** **Settler** checks `unknown` rows with `get_booking_status(orderId)` only; missing `orderId` → `needs_human = true`.

### Paid UPI booking
1. **Entry:** User or Gemini Chat selects paid deal.
2. **Safety (Lock):** Save `pending` row (`payment_state = created`) in **Ledger**.
3. **Safety (Gate):** `start_cart` (save `cart_key`) → `get_payment_options` (require `UPI`) → `place_booking(paymentMethod="UPI", cartKey=...)` → save `vendor_order_id` + `paasId` (and polling bounds in `last_response`) → mark `status = unknown`, `payment_state = pending`.
4. **External:** User completes payment in Swiggy's own UPI flow.
5. **Recovery:** **Settler** polls `check_payment_status(order_id, paas_id)`. On `success`: call `confirm_order(order_id, paas_id)` only if `confirmed=false` (never auto-retry `confirm_order`), then `get_booking_status` → `confirmed` + `paid`. Abandoned/unpaid → call `get_booking_status` and mark `failed` + `abandoned` only if nothing was booked.

## Decisions
- Architectural decisions live in `docs/adr/NNNN-slug.md` (`0001-postgres-write-ahead-guard.md`, `0002-partial-unique-active-intent.md`, `0003-adapter-contract-and-swap.md`).
