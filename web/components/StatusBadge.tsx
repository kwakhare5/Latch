import type { ActionItem } from "@/lib/api";

interface StatusBadgeProps {
  status: ActionItem["status"];
  needsHuman?: boolean;
}

const STATUS_STYLES: Record<ActionItem["status"], { className: string; label: string }> = {
  confirmed: {
    className: "bg-emerald-50 text-emerald-700",
    label: "✓ Confirmed",
  },
  unknown: {
    className: "bg-amber-50 text-amber-800",
    label: "unknown",
  },
  pending: {
    className: "bg-amber-50 text-amber-800",
    label: "pending",
  },
  failed: {
    className: "bg-red-50 text-red-700",
    label: "Failed",
  },
  superseded: {
    className: "bg-[#f5f5f5] text-[#525252]",
    label: "superseded",
  },
};

export function StatusBadge({ status, needsHuman = false }: StatusBadgeProps) {
  const style = STATUS_STYLES[status];

  return (
    <>
      <span
        className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold ${style.className}`}
      >
        {style.label}
      </span>
      {needsHuman && (
        <div className="mt-1 text-[11px] font-bold text-amber-700">
          needs_human
        </div>
      )}
    </>
  );
}
