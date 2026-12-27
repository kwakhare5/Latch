# Latch

An execution-safety and history layer sitting between users or AI agents and unsafe third-party booking tools (starting with Swiggy Dineout).

## Language

**Action**:
A single recorded attempt to run a protected write operation, stored permanently in the **Ledger** before any external call is made.
_Avoid_: Transaction, request, log entry, job

**Intent**:
The normalized business meaning of what the user wants to book (venue, slot, party size, deal), independent of how many times they click or retry.
_Avoid_: Payload, command, request body

**Idempotency Key**:
The unique lock assigned to one **Action** attempt so concurrent or repeated requests cannot trigger a second external booking call.
_Avoid_: Request ID, trace ID, dedupe token

**Guard**:
The single execution gate allowed to invoke protected external write tools (such as booking a table or creating a cart).
_Avoid_: Wrapper, proxy, middleware, service

**Ledger**:
The permanent, append-only history of all **Actions** and their outcomes, queried directly without calling the external provider.
_Avoid_: Audit log, cache, history table

**Settler**:
The recovery process that checks `unknown` **Actions** using read-only status calls until they reach a clear outcome or require human review.
_Avoid_: Worker, cron, retry loop

**Unknown**:
An **Action** outcome where the external call timed out, crashed, or errored ambiguously, so Latch cannot prove whether a booking occurred and must never blindly retry.
_Avoid_: Failed, pending, error, timeout

**Needs Human**:
A flag on an `unknown` **Action** indicating that automated status checks cannot resolve it (no external order ID exists, or checks were exhausted), requiring the user to verify directly in the provider app or support line.
_Avoid_: Manual error, stuck, dead-letter

**Adapter**:
A provider-specific translator (such as Swiggy Dineout, Swiggy Scenes, or the local test Stub) plugged into the **Guard** without changing core safety rules.
_Avoid_: Integration, plugin, connector

**Stub Mode**:
Running Latch against the local, fault-injecting test **Adapter** as a fixed demo user with zero external calls, zero login wall, and zero risk of real bookings.
_Avoid_: Mock mode, dry-run, fake backend

**Live Mode**:
Running Latch against a real external provider **Adapter** with authenticated user sessions; failures surface loudly and never fall back to **Stub Mode**.
_Avoid_: Prod mode, fallback mode
