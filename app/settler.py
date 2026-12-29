"""In-process Settler for read-only reconciliation of `unknown` Actions.

Never invokes protected adapter write methods directly. All status checks go
through `app.guard.check_action_status`.
"""

import asyncio
import time
from dataclasses import dataclass, field
from uuid import UUID

from app.adapters.base import BookingAdapter
from app.db import ActionRecord, list_settler_candidates, update_action_outcome
from app.guard import check_action_status

BACKOFF_SCHEDULE_S: tuple[int, ...] = (10, 30, 60, 120, 120, 120, 120)
DEFAULT_MAX_CHECKS = 7
DEFAULT_TICK_INTERVAL_S = 5.0
MAX_CONSECUTIVE_ERRORS = 3
MIN_RETRY_INTERVAL_S = 10.0


@dataclass
class SettlerState:
    """In-memory retry/backoff overrides keyed by Action ID."""

    next_check_at: dict[UUID, float] = field(default_factory=dict)
    consecutive_errors: dict[UUID, int] = field(default_factory=dict)

    def clear(self, action_id: UUID) -> None:
        self.next_check_at.pop(action_id, None)
        self.consecutive_errors.pop(action_id, None)


def backoff_delay_s(check_count: int) -> float:
    idx = min(max(check_count, 0), len(BACKOFF_SCHEDULE_S) - 1)
    return float(BACKOFF_SCHEDULE_S[idx])


def is_action_due(
    action: ActionRecord,
    state: SettlerState,
    now: float,
    *,
    max_checks: int = DEFAULT_MAX_CHECKS,
) -> bool:
    """Return True if `action` is eligible and due for a status check at `now`."""
    if action.status != "unknown":
        return False
    if action.needs_human:
        return False
    if not action.vendor_order_id:
        return False
    if action.check_count >= max_checks:
        return False

    delay = backoff_delay_s(action.check_count)
    db_due_at = action.updated_at.timestamp() + delay
    override_due_at = state.next_check_at.get(action.id, 0.0)
    return now >= max(db_due_at, override_due_at)


async def tick_once(
    database_url: str,
    adapter: BookingAdapter,
    state: SettlerState,
    *,
    user_id: str | None = None,
    max_checks: int = DEFAULT_MAX_CHECKS,
    now: float | None = None,
) -> list[ActionRecord]:
    """Run one read-only Settler sweep for `adapter`."""
    ts = time.time() if now is None else now
    candidates = list_settler_candidates(
        database_url,
        adapter=adapter.name,
        user_id=user_id,
        max_checks=max_checks,
    )
    updated_rows: list[ActionRecord] = []

    for candidate in candidates:
        if not is_action_due(candidate, state, ts, max_checks=max_checks):
            continue

        try:
            updated = await check_action_status(
                database_url,
                adapter,
                candidate.id,
                max_checks=max_checks,
            )
        except Exception as exc:
            err_count = state.consecutive_errors.get(candidate.id, 0) + 1
            state.consecutive_errors[candidate.id] = err_count
            if err_count >= MAX_CONSECUTIVE_ERRORS:
                flagged = update_action_outcome(
                    database_url,
                    candidate.id,
                    status="unknown",
                    needs_human=True,
                    failure_reason="Could not reach Swiggy to verify status. Check the Swiggy app.",
                )
                state.clear(candidate.id)
                updated_rows.append(flagged)
            else:
                state.next_check_at[candidate.id] = ts + max(
                    backoff_delay_s(candidate.check_count),
                    MIN_RETRY_INTERVAL_S,
                )
            continue

        updated_rows.append(updated)

        if updated.status in ("confirmed", "failed") or updated.needs_human:
            state.clear(candidate.id)
            continue

        retry_after_raw = (
            updated.last_response.get("retry_after_s")
            if isinstance(updated.last_response, dict)
            else None
        )
        if retry_after_raw is not None:
            err_count = state.consecutive_errors.get(candidate.id, 0) + 1
            state.consecutive_errors[candidate.id] = err_count
            if err_count >= MAX_CONSECUTIVE_ERRORS:
                flagged = update_action_outcome(
                    database_url,
                    candidate.id,
                    status="unknown",
                    needs_human=True,
                    failure_reason=(
                        f"Rate limited {err_count} times; check manually in app"
                    ),
                )
                state.clear(candidate.id)
                updated_rows[-1] = flagged
            else:
                try:
                    retry_after = float(retry_after_raw)
                except (TypeError, ValueError):
                    retry_after = MIN_RETRY_INTERVAL_S
                state.next_check_at[candidate.id] = ts + max(
                    retry_after,
                    MIN_RETRY_INTERVAL_S,
                )
        else:
            state.consecutive_errors.pop(candidate.id, None)
            state.next_check_at.pop(candidate.id, None)

    return updated_rows


async def run_settler_loop(
    database_url: str,
    adapter: BookingAdapter,
    state: SettlerState,
    *,
    interval_s: float = DEFAULT_TICK_INTERVAL_S,
    max_checks: int = DEFAULT_MAX_CHECKS,
) -> None:
    """Run the Settler sweep periodically until cancelled."""
    while True:
        try:
            await tick_once(
                database_url,
                adapter,
                state,
                max_checks=max_checks,
            )
        except asyncio.CancelledError:
            raise
        except Exception:
            # Keep the background loop alive across transient DB hiccups.
            pass
        await asyncio.sleep(interval_s)
