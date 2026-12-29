import type { LedgerAction } from "./api";

export function formatActionLabel(action: LedgerAction): string {
  if (action.needs_human) {
    return "Check Swiggy app or call 080-67466729.";
  }
  if (action.status === "confirmed") {
    return action.vendor_order_id
      ? `✓ Booked · ${action.vendor_order_id}`
      : "✓ Booked";
  }
  if (action.status === "unknown" && action.payment_state === "pending") {
    return "Awaiting payment — finish UPI first.";
  }
  if (action.status === "unknown") {
    return "Checking status — please don't book again.";
  }
  if (action.status === "failed") {
    return action.failure_reason
      ? `Failed · ${action.failure_reason}`
      : "Failed";
  }
  return "Starting";
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatPercent(rate: number | null): string {
  if (rate === null || Number.isNaN(rate)) return "—";
  return `${(rate * 100).toFixed(1)}%`;
}

export function formatSeconds(secs: number | null): string {
  if (secs === null || Number.isNaN(secs)) return "—";
  return `${secs.toFixed(1)}s`;
}
