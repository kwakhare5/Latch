"""Synchronous psycopg v3 Ledger layer for the frozen `actions` table."""

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

_SCHEMA_PATH = Path(__file__).resolve().parent.parent / "schema.sql"


def ensure_schema(database_url: str) -> None:
    """Apply idempotent schema.sql statements on startup."""
    sql = _SCHEMA_PATH.read_text(encoding="utf-8")
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(sql)
        conn.commit()


@dataclass(frozen=True)
class ActionRecord:
    id: UUID
    user_id: str
    adapter: str
    tool_name: str
    request_fingerprint: str
    idempotency_key: str
    status: str
    vendor_order_id: str | None
    cart_key: str | None
    amount_inr: int | None
    payment_state: str | None
    check_count: int
    needs_human: bool
    last_response: dict[str, Any] | None
    failure_reason: str | None
    created_at: datetime
    updated_at: datetime


def _row_to_action(row: dict[str, Any]) -> ActionRecord:
    return ActionRecord(
        id=row["id"],
        user_id=row["user_id"],
        adapter=row["adapter"],
        tool_name=row["tool_name"],
        request_fingerprint=row["request_fingerprint"],
        idempotency_key=row["idempotency_key"],
        status=row["status"],
        vendor_order_id=row["vendor_order_id"],
        cart_key=row["cart_key"],
        amount_inr=row["amount_inr"],
        payment_state=row["payment_state"],
        check_count=row["check_count"],
        needs_human=row["needs_human"],
        last_response=row["last_response"],
        failure_reason=row["failure_reason"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _fetch_conflicting_action(
    cur: psycopg.Cursor[dict[str, Any]],
    *,
    user_id: str,
    adapter: str,
    tool_name: str,
    request_fingerprint: str,
    idempotency_key: str,
) -> ActionRecord | None:
    cur.execute(
        """
        SELECT *
        FROM actions
        WHERE idempotency_key = %s
        LIMIT 1
        """,
        (idempotency_key,),
    )
    row = cur.fetchone()
    if row:
        return _row_to_action(row)

    cur.execute(
        """
        SELECT *
        FROM actions
        WHERE user_id = %s
          AND adapter = %s
          AND tool_name = %s
          AND request_fingerprint = %s
          AND status IN ('pending', 'unknown', 'confirmed')
        LIMIT 1
        """,
        (user_id, adapter, tool_name, request_fingerprint),
    )
    row = cur.fetchone()
    return _row_to_action(row) if row else None


def insert_pending_action(
    database_url: str,
    *,
    user_id: str,
    adapter: str,
    tool_name: str,
    request_fingerprint: str,
    idempotency_key: str,
    payment_state: str = "not_needed",
    amount_inr: int | None = None,
) -> tuple[ActionRecord, bool]:
    """Commit a `pending` row before any external call.

    Returns `(action, created)`. If either `UNIQUE (idempotency_key)` or the
    active-intent partial unique index blocks the insert, returns
    `(existing_action, False)`.
    """
    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            try:
                cur.execute(
                    """
                    INSERT INTO actions (
                        user_id,
                        adapter,
                        tool_name,
                        request_fingerprint,
                        idempotency_key,
                        status,
                        payment_state,
                        amount_inr
                    )
                    VALUES (%s, %s, %s, %s, %s, 'pending', %s, %s)
                    RETURNING *
                    """,
                    (
                        user_id,
                        adapter,
                        tool_name,
                        request_fingerprint,
                        idempotency_key,
                        payment_state,
                        amount_inr,
                    ),
                )
                row = cur.fetchone()
                assert row is not None
                conn.commit()
                return _row_to_action(row), True
            except psycopg.errors.UniqueViolation:
                conn.rollback()
                existing = _fetch_conflicting_action(
                    cur,
                    user_id=user_id,
                    adapter=adapter,
                    tool_name=tool_name,
                    request_fingerprint=request_fingerprint,
                    idempotency_key=idempotency_key,
                )
                if existing is None:
                    raise
                return existing, False


def claim_pending_action(database_url: str, action_id: UUID) -> bool:
    """Atomically claim a freshly inserted `pending` row before calling the adapter."""
    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE actions
                SET last_response = jsonb_build_object('claimed', true),
                    updated_at = now()
                WHERE id = %s
                  AND status = 'pending'
                  AND last_response IS NULL
                RETURNING id
                """,
                (action_id,),
            )
            claimed = cur.fetchone() is not None
            conn.commit()
            return claimed


def update_action_outcome(
    database_url: str,
    action_id: UUID,
    *,
    status: str,
    vendor_order_id: str | None = None,
    cart_key: str | None = None,
    payment_state: str | None = None,
    check_count: int | None = None,
    needs_human: bool | None = None,
    last_response: dict[str, Any] | None = None,
    failure_reason: str | None = None,
) -> ActionRecord:
    """Update an existing action row with its latest outcome."""
    set_clauses = ["status = %s", "updated_at = now()"]
    params: list[Any] = [status]

    if vendor_order_id is not None:
        set_clauses.append("vendor_order_id = %s")
        params.append(vendor_order_id)
    if cart_key is not None:
        set_clauses.append("cart_key = %s")
        params.append(cart_key)
    if payment_state is not None:
        set_clauses.append("payment_state = %s")
        params.append(payment_state)
    if check_count is not None:
        set_clauses.append("check_count = %s")
        params.append(check_count)
    if needs_human is not None:
        set_clauses.append("needs_human = %s")
        params.append(needs_human)
    if last_response is not None:
        set_clauses.append("last_response = %s")
        params.append(Jsonb(last_response))
    if failure_reason is not None:
        set_clauses.append("failure_reason = %s")
        params.append(failure_reason)

    params.append(action_id)
    sql = f"UPDATE actions SET {', '.join(set_clauses)} WHERE id = %s RETURNING *"

    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            row = cur.fetchone()
            if row is None:
                raise LookupError(f"Action not found: {action_id}")
            conn.commit()
            return _row_to_action(row)


def get_action(database_url: str, action_id: UUID) -> ActionRecord | None:
    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM actions WHERE id = %s", (action_id,))
            row = cur.fetchone()
            return _row_to_action(row) if row else None


def list_actions(
    database_url: str,
    *,
    adapter: str | None = None,
    user_id: str | None = None,
    limit: int = 100,
) -> list[ActionRecord]:
    conditions: list[str] = []
    params: list[Any] = []
    if adapter is not None:
        conditions.append("adapter = %s")
        params.append(adapter)
    if user_id is not None:
        conditions.append("user_id = %s")
        params.append(user_id)
    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    params.append(limit)

    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"SELECT * FROM actions {where} ORDER BY created_at DESC LIMIT %s",
                params,
            )
            return [_row_to_action(row) for row in cur.fetchall()]


def recover_pending_actions(database_url: str, *, user_id: str | None = None) -> int:
    """On startup, mark every leftover `pending` row as `unknown`.

    Never auto-retries. Rows without `vendor_order_id` are flagged `needs_human = true`.
    """
    where = "WHERE status = 'pending'"
    params: list[Any] = []
    if user_id is not None:
        where += " AND user_id = %s"
        params.append(user_id)

    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                UPDATE actions
                SET status = 'unknown',
                    needs_human = (vendor_order_id IS NULL),
                    failure_reason = COALESCE(
                        failure_reason,
                        'Process restarted while booking was pending'
                    ),
                    updated_at = now()
                {where}
                """,
                params,
            )
            count = cur.rowcount
            conn.commit()
            return count


def list_settler_candidates(
    database_url: str,
    *,
    adapter: str | None = None,
    user_id: str | None = None,
    max_checks: int = 7,
    limit: int = 50,
) -> list[ActionRecord]:
    """Return `unknown` rows eligible for automated read-only status checks."""
    conditions = [
        "status = 'unknown'",
        "needs_human = false",
        "vendor_order_id IS NOT NULL",
        "check_count < %s",
    ]
    params: list[Any] = [max_checks]
    if adapter is not None:
        conditions.append("adapter = %s")
        params.append(adapter)
    if user_id is not None:
        conditions.append("user_id = %s")
        params.append(user_id)
    params.append(limit)

    where = " AND ".join(conditions)
    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT *
                FROM actions
                WHERE {where}
                ORDER BY updated_at ASC
                LIMIT %s
                """,
                params,
            )
            return [_row_to_action(row) for row in cur.fetchall()]


def get_proof_metrics(
    database_url: str,
    *,
    adapter: str,
    user_id: str | None = None,
) -> dict[str, Any]:
    """Compute live proof metrics directly from SQL on `actions`."""
    where = "WHERE adapter = %s"
    params: list[Any] = [adapter]
    if user_id is not None:
        where += " AND user_id = %s"
        params.append(user_id)

    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT
                    COUNT(*)::int AS total_actions,
                    COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
                    COUNT(*) FILTER (WHERE status = 'unknown')::int AS unknown,
                    COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
                    COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
                    COUNT(*) FILTER (WHERE needs_human = true)::int AS needs_human,
                    ROUND(
                        COUNT(*) FILTER (WHERE status = 'unknown')::numeric
                        / NULLIF(COUNT(*), 0),
                        4
                    ) AS unknown_rate,
                    ROUND(
                        (
                            percentile_cont(0.5) WITHIN GROUP (
                                ORDER BY EXTRACT(EPOCH FROM (updated_at - created_at))
                            ) FILTER (WHERE status IN ('confirmed', 'failed'))
                        )::numeric,
                        2
                    ) AS median_settle_seconds
                FROM actions
                {where}
                """,
                params,
            )
            row = cur.fetchone()
            assert row is not None
            metrics = dict(row)

            cur.execute(
                f"""
                SELECT tool_name, COUNT(*)::int AS count
                FROM actions
                {where} AND status = 'failed'
                GROUP BY tool_name
                ORDER BY count DESC, tool_name ASC
                """,
                params,
            )
            metrics["failures_by_tool"] = {
                r["tool_name"]: r["count"] for r in cur.fetchall()
            }
            return metrics
