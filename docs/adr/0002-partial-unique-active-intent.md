# Partial unique index for active intents

We enforce uniqueness in Postgres with two constraints on `actions`: `UNIQUE (idempotency_key)` on every row, plus a partial unique index on `(user_id, adapter, tool_name, request_fingerprint) WHERE status IN ('pending', 'unknown', 'confirmed')`. This prevents double-booking across concurrent clicks and duplicate intents, while still letting a user legitimately retry with a fresh `idempotency_key` after a proven `failed` attempt.

## Considered Options

- **Global `UNIQUE (request_fingerprint)`:** Rejected because it would permanently block a user from re-booking the same slot after a clean failure (e.g., temporary network refusal proved not booked).
- **Application-only check before insert:** Rejected because two concurrent requests can both pass the check before either inserts.
