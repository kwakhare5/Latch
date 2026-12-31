# Latch — PRD

> **One-liner:** MCP servers let AI agents double-book and lose the receipt. **Latch** puts exactly-once execution and a permanent booking history in front of Swiggy Dineout—proven against real bookings, timeouts, and crashes.

Status: v1 built and deployed in sandbox mode (`ADAPTER_MODE=stub`); live Swiggy access pending (`403 AmazonS3`).  
Scope: **v1** = Latch core + Swiggy Dineout (free + paid UPI, manual booking only). **v2** = Built-in Gemini chat + Swiggy Scenes adapter (events & shows).

---

## 1. What Latch is (in plain English)

When an AI agent or a user clicks "Book" on a flaky network, two things go wrong on Swiggy's Dineout MCP server (`mcp.swiggy.com/dineout`):

1. **Double-booking:** `book_table` takes no idempotency key. If a call times out and retries, Swiggy can book two tables or charge twice.
2. **Lost history:** Swiggy has no `list_bookings` tool. If you lose the `orderId`, you cannot ask Swiggy what you booked.

**Latch** sits between the user/AI agent and Swiggy's MCP server. It adds **two things** Swiggy does not have:

1. **The Guard:** one single code path that guarantees **one intent = at most one booking call**, even on double-taps, dropped networks, retries, or process crashes.
2. **The Ledger (Booking History):** Postgres tables (`actions`, `user_sessions`, `oauth_clients`) that record every booking attempt *before* the network call, keep the `orderId`, and verify `unknown` bookings using `get_booking_status`.

Latch is designed to be **tool-agnostic**: the guard and ledger work for any unsafe MCP write tool, and **Swiggy Dineout** (free tables + paid UPI deals) is the first live adapter.

*(Note: Swiggy also has no cancel or reschedule tool. Latch does not fake one—it points users to the Swiggy app or customer care at `080-67466729`.)*

---

## 2. How Latch works (high-level)

```text
  [ Manual Web Buttons ] ──┐
                           ├──► Latch Guard & Ledger (FastAPI + FastMCP) ──► Postgres (`actions`)
  [ AI Chat Box (v2)   ] ──┘                 │
                                             ├──► Real: mcp.swiggy.com/dineout (OAuth 2.1 + PKCE)
                                             └──► Test: In-process StubAdapter (counts calls & faults)
```

- **Both** manual buttons and the AI chat box call the **exact same Latch Python guard functions**. Zero duplicated booking logic.
- Swiggy's MCP servers are **not** replaced or modified. Latch is a safe client layer in front of them.
- No Redis, no Celery, no microservices. One Python backend, one Next.js frontend, one Postgres database.

---

## 3. What is verified from Swiggy Builders Club docs

Checked directly against `mcp.swiggy.com`:

- **Localhost needs no approval:** `http://localhost` works immediately with real Swiggy Dineout data and OAuth 2.1 + PKCE (S256).
- **Production access** is requested *after* the local app works, at `mcp.swiggy.com/builders/access`, with: app name, exact HTTPS redirect URI, selected server (`dineout`), use case/QPS, and a short demo video (also accepted at `builders@swiggy.in`).
- **No server-side dedupe:** Swiggy docs explicitly warn not to retry `book_table` after a timeout or unclear error.
- **Status check requires `orderId`:** `get_booking_status(orderId)` returns `confirmed`, `cancelled`, or `completed`.
- **Rate limits:** Swiggy sets no `X-RateLimit-*` headers. Their gateway returns HTTP `429` with `Retry-After` (surfaces as MCP JSON-RPC error `-32000`). Back off using `Retry-After`.
- **Tokens:** Strictly user-delegated OAuth 2.1 + PKCE (no app-wide bot token). Access tokens are short-lived signed JWTs; `refresh_access_token()` (calling Swiggy's `POST {swiggy_auth_base}/token`) is implemented and unit-tested, though not yet auto-wired on `401`. Never retry a booking call after a `401`.
- **Cancellations:** Not supported via MCP; users cancel in the Swiggy app or call `080-67466729`.

---

## 4. The 3 views (one simple website)

Next.js App Router UI in `web/` talking to the FastAPI JSON API.

### View 1 — Book (Manual)
- **Manual mode:** pick city/area, party size, date/time → search restaurants (`search_restaurants_dineout`) → inspect details/slots (`get_restaurant_details`, `get_available_slots`) → click **Book free table** (paid slots locked in UI until live testing).
- *(Chat mode via Gemini is deferred to v2.)*
- Shows clear plain-English states: `Starting`, `Booked`, `Awaiting payment`, `Checking`, `Failed`, and `Needs you`.

### View 2 — Booking History (Ledger)
- Table of every row in Postgres: venue/summary, `status`, `idempotency_key`, `vendor_order_id`, amount (if paid), timestamps, and plain failure reason.
- **Check status** button on any `unknown` row (calls `get_booking_status(orderId)` only—never `book_table`). In live mode, routes require login and scope rows strictly to `session.user_id`.
- Opening this page makes **zero** Swiggy calls.

### View 3 — Inline Proof & Demo (`/#demo`)
- Live 3-tab demo inline on the home page, aimed at the local stub adapter (no real money spent):
  1. **Run double-tap** (2 concurrent calls, same intent → 1 booking)
  2. **Run timeout** (dropped response → checking, 0 blind retries, status check settles it)
  3. **Run crash** (row saved before call → recovers as checking, never re-books)
- Live metrics API (`/api/proof`) computed directly from SQL queries on `actions`:
  - Booking calls per confirmed booking (target: **1.0**)
  - Duplicate taps / retries blocked
  - `unknown` rate and median settle time
  - Failures by tool (`failures_by_tool`)

---

## 5. Core data model

One permanent record per booking attempt (see [ARCHITECTURE.md](ARCHITECTURE.md) for the exact SQL schema and session storage):

- **Identity:** unique row ID, owner (`user_id`), provider (`adapter`), tool name, normalized intent fingerprint, and unique `idempotency_key`.
- **State:** `status` (`pending`, `confirmed`, `unknown`, `failed`, `superseded`), `vendor_order_id`, `cart_key`, `amount_inr`, `payment_state`, `check_count`, `needs_human`, stripped `last_response`, plain-English `failure_reason`, and timestamps.
- **Uniqueness rule:** duplicate active intents (`pending`, `unknown`, `confirmed`) are blocked; a fresh attempt is allowed only after a proven `failed` outcome.

### Status transitions
- New → `pending` (written and committed *before* calling Swiggy)
- `pending` → `confirmed` (order ID returned & confirmed, or paid flow finished)
- `pending` → `failed` (clear error proving nothing was booked)
- `pending` → `unknown` (timeout, 5xx, dropped connection, or stale `pending` row after crash)
- `unknown` → `confirmed` (`get_booking_status` says confirmed)
- `unknown` → `failed` (`get_booking_status` says cancelled, or payment abandoned & confirmed unpaid)
- `confirmed` → `failed` (later status check says cancelled in Swiggy app)
- `pending` / `unknown` → `superseded`: **never**

---

## 6. Exactly-once rules

1. **Single gate:** No code outside `app/guard.py` may call adapter write methods (`.place_booking` / `.start_cart` / `.finalize_order`), and raw Swiggy tool strings (`"book_table"` / `"create_cart"` / `"confirm_order"`) live only in `app/adapters/dineout.py` (enforced by an automated grep test).
2. **Write before call:** Commit the `pending` row in Postgres *before* sending the HTTP/MCP call.
3. **Unique key lock:** Duplicate `idempotency_key` (or duplicate active intent in `pending`/`unknown`/`confirmed`) returns the existing row's state instead of calling Swiggy. A fresh `idempotency_key` is allowed only after a proven `failed` row.
4. **Atomic claim & boot recovery:** Transition to in-flight with `UPDATE actions SET ... WHERE id = $1 AND status = 'pending'`. Zero rows updated = stop. On server startup, immediately move every leftover `pending` row to `unknown` (single-process rule).
5. **Timeout = `unknown`:** Never treat a timeout, 5xx, or post-`401` as "safe to retry".
6. **Status-only recovery:** From `unknown`, only `get_booking_status(orderId)` is allowed.
7. **No `orderId` = human check:** If we timed out without receiving an `orderId`, mark `unknown` + `needs_human = true` and tell the user to check the Swiggy app or call `080-67466729`.
8. **No delete button:** Ledger rows are permanent history.

---

## 7. Settling `unknown` rows

- Runs as a tiny **in-process background loop** inside FastAPI (no Redis/Celery, currently started in `stub` mode only) plus the manual **Check status** button in Bookings (`/ledger`).
- **Only** polls rows that have a `vendor_order_id`.
- Backoff schedule: `10s → 30s → 1m → 2m` (max **7 checks**, max ~10 minutes, never faster than 1 check per 10 seconds per row).
- On error/rate limit (`429` / `-32000`): honor `Retry-After` and back off. After 3 failed checks, set `needs_human = true`.
- Never marks an unclear row as `failed` just to look clean.

---

## 8. Dineout flows (Free + Paid UPI)

- **Free table (₹0):**
  1. Re-check slot (`get_available_slots`)
  2. Insert `pending` row (`payment_state = not_needed`)
  3. Call `book_table` via guard → save `vendor_order_id` → mark `confirmed`
- **Paid prebook deal (UPI):**
  1. Re-check slot (`get_available_slots`)
  2. Insert `pending` row (`payment_state = created`)
  3. Call `create_cart` → save `cart_key` (if `Failed`, mark `failed` + `failed`; if `Unknown`/`429`, mark `unknown` + `needs_human = true`)
  4. Call `get_payment_options` (verify `UPI` is available; otherwise mark `failed` + `failed`)
  5. Call `book_table(paymentMethod="UPI", cartKey=...)` → save `vendor_order_id`, `paasId` (and `pollingIntervalInMs` / `maxTimeToPollForInMs` in `last_response`) → mark `status = unknown`, `payment_state = pending`
  6. User pays in Swiggy's own UPI flow (Latch never touches card/PIN/bank details)
  7. Poll `check_payment_status(orderId, paasId)` (respecting `pollingIntervalInMs` / `maxTimeToPollForInMs` and backoff; stop on terminal `success`, `failed`, `cancelled`, `refund-initiated`, `cart_changed`)
  8. When `success`: if `confirmed=false`, call `confirm_order(orderId, paasId)` (never auto-retry on `Unknown`/`429`; keep `payment_state = paid`, `status = unknown`, `needs_human = true`), then `get_booking_status` → `confirmed` + `paid`
  9. If abandoned/unpaid: call `get_booking_status`; mark `failed` + `abandoned` only when status agrees nothing was booked. If unclear: stay `unknown`. Never create a second cart for the same intent.

---

## 9. Auth, security, and limits

- **OAuth 2.1 + PKCE (S256)** user login.
- Access & refresh tokens stored **server-side only**, encrypted per `user_id`—never in URLs, browser storage, or logs. Session cookies set `secure=True` whenever `SWIGGY_REDIRECT_URI` uses `https://`, and live `/api/ledger` endpoints require login scoped strictly to `session.user_id`.
- Latch v1 is a web app with manual booking only (built-in Gemini chat and external MCP server exposure are deferred to v2).
- On `401`: `refresh_access_token()` exists for Swiggy's `POST {swiggy_auth_base}/token` endpoint (not yet auto-wired in `app/`); currently `401` maps to `Unknown` on writes and prompts login again on reads. **Never** retry a booking call after a `401`.
- Rate-limit safety: honor HTTP `429` `Retry-After`, no background slot polling, opening Ledger makes zero Swiggy calls.
- Never show raw stack traces, tokens, or other users' order IDs. Never show a green tick without `confirmed`.

---

## 10. Proof tests (runnable on the in-process `StubAdapter`)

- **T1 — Double-tap:** 2 concurrent requests, same intent → 1 row, **1** `book_table` call.
- **T2 — Timeout (no `orderId`):** → `unknown`, `needs_human = true`, **0** retries, no green tick.
- **T3 — Timeout (with `orderId`):** → `unknown` with `orderId` saved → status check settles to `confirmed`, **1** `book_table` call total.
- **T4 — Stale retry:** tap Book again on an `unknown` row → **0** new booking calls.
- **T5 — Free vs Paid chain:** free skips cart; paid never calls `confirm_order` before `check_payment_status` says paid.
- **T6 — Abandoned payment:** becomes `failed` only when status agrees nothing was booked; otherwise stays `unknown`.
- **T7 — Cancelled upstream:** `confirmed` row becomes `failed` on later status check showing cancelled.
- **T8 — Crash mid-flight:** kill process between DB write and Swiggy call → restarts as `unknown`, **0** auto-retries.
- **T9 — Grep gate:** fails CI/check if `.place_booking` / `.start_cart` / `.finalize_order` is called outside `app/guard.py`, or raw `"book_table"` / `"create_cart"` / `"confirm_order"` appears outside `app/adapters/dineout.py`.

---

## 11. Build phases

Implementation is broken into **6 ordered phases** (simplest working core first, live Swiggy swap last) inside [TASKS.md](TASKS.md).

---

## 12. Planned for v2 — Swiggy Scenes adapter

Once v1 (Latch core + Dineout) is shipped and proven, add **Swiggy Scenes** (`mcp.swiggy.com/scenes`, 15 tools) as the second live adapter on top of the exact same `actions` table and `guard.py`—no changes to the core engine:

- **Tools wrapped:** `discover_events` / `search_events` / `get_events_collection` → `get_event_details` → `list_event_shows` → `create_event_cart` (`FREE` or `UPI`) → `get_payment_options` → `place_event_order` (guarded, never retried on timeout) → `check_payment_status` (poll using `maxTimeToPollForInMs`) → `confirm_order` → `get_event_booking_status(orderId)`.
- **Goal:** Prove the guard is genuinely tool-agnostic across two different real-world Swiggy MCP servers (dinner + live shows/movies).

---

## 13. Deliberately out of scope

- **Built-in Gemini chat:** Deferred to v2 (manual booking only in v1).
- **Cancel / reschedule / refunds:** Not exposed by Swiggy MCP.
- **Shared friend links, bill splitting, group chat, waitlists, reviews.**
- **Microservices, Redis, Celery, Kubernetes.**

---

## 14. Links

- Builders Club home: https://mcp.swiggy.com/builders/
- Builders Club access form: https://mcp.swiggy.com/builders/access
- Dineout MCP reference: https://mcp.swiggy.com/builders/docs/reference/dineout/
- Scenes MCP reference: https://mcp.swiggy.com/builders/docs/reference/scenes/
- Swiggy Dineout customer care: `080-67466729`
- Swiggy MCP team: `builders@swiggy.in`
