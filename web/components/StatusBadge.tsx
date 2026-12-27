import type { ActionStatus } from "@/lib/api";

interface StatusBadgeProps {
  status: ActionStatus;
  needsHuman?: boolean;
}

export function StatusBadge({ status, needsHuman }: StatusBadgeProps) {
  if (needsHuman) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-status-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
        needs_human
      </span>
    );
  }
  if (status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-success-soft px-2.5 py-0.5 text-[12px] font-medium text-status-success">
        <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
        confirmed
      </span>
    );
  }
  if (status === "unknown") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-status-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
        unknown
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef2f2] px-2.5 py-0.5 text-[12px] font-medium text-[#b91c1c]">
        <span className="h-1.5 w-1.5 rounded-full bg-status-error" />
        failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-neutral px-2.5 py-0.5 text-[12px] font-medium text-ink-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      pending
    </span>
  );
}
