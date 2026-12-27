import type { ActionItem } from "@/lib/api";

interface StatusBadgeProps {
  status: ActionItem["status"];
  needsHuman?: boolean;
}

const STATUS_STYLES: Record<
  ActionItem["status"],
  { className: string; label: string }
> = {
  confirmed: {
    className: "bg-ok-soft text-ok",
    label: "✓ Confirmed",
  },
  unknown: {
    className: "bg-warn-soft text-warn",
    label: "unknown",
  },
  pending: {
    className: "bg-info-soft text-info",
    label: "pending",
  },
  failed: {
    className: "bg-danger-soft text-danger",
    label: "Failed",
  },
  superseded: {
    className: "bg-surface text-ink-muted",
    label: "superseded",
  },
};

export function StatusBadge({ status, needsHuman = false }: StatusBadgeProps) {
  const style = STATUS_STYLES[status];

  return (
    <div className="flex flex-col items-start gap-1">
      <span
        className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${style.className}`}
      >
        {style.label}
      </span>
      {needsHuman && (
        <span className="font-mono text-xs font-semibold text-warn">
          needs_human
        </span>
      )}
    </div>
  );
}
