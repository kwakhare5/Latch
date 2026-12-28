import type { ActionStatus } from "@/lib/api";

interface StatusBadgeProps {
  status: ActionStatus;
  needsHuman?: boolean;
  paymentState?: string | null;
}

export function StatusBadge({
  status,
  needsHuman,
  paymentState,
}: StatusBadgeProps) {
  if (needsHuman) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-status-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
        Needs you
      </span>
    );
  }
  if (status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-success-soft px-2.5 py-0.5 text-[12px] font-medium text-status-success">
        <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
        Booked
      </span>
    );
  }
  if (status === "unknown" && paymentState === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-status-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
        Awaiting payment
      </span>
    );
  }
  if (status === "unknown") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-status-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
        Checking
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef2f2] px-2.5 py-0.5 text-[12px] font-medium text-[#b91c1c]">
        <span className="h-1.5 w-1.5 rounded-full bg-status-error" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-neutral px-2.5 py-0.5 text-[12px] font-medium text-ink-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      Starting
    </span>
  );
}
