# Single-process write-ahead guard in Postgres

Latch runs as a single Python process backed only by Postgres (`actions` and `user_sessions`), using a write-ahead `pending` row, database uniqueness constraints, and an in-process **Settler** loop—with no Redis, Celery, or microservices. Because the core guarantee is preventing double-bookings on unsafe MCP write tools, one transactional store is simpler and eliminates split-brain failure modes between a queue and a database.

## Considered Options

- **Redis + Celery workers:** Rejected for v1 because it adds two moving parts, extra deployment complexity, and new failure modes between queue delivery and ledger state.
- **In-memory locks only:** Rejected because a process restart or crash loses all locks and allows double-booking on retry.
