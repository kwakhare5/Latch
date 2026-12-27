interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  variant?: "default" | "muted";
  valueClassName?: string;
}

export function StatCard({
  label,
  value,
  subtext,
  variant = "default",
  valueClassName = "text-ink",
}: StatCardProps) {
  const bgClass = variant === "muted" ? "bg-surface" : "bg-panel shadow-xs";

  return (
    <div className={`rounded-2xl border border-border p-6 ${bgClass}`}>
      <div className="text-xs font-semibold text-ink-subtle">{label}</div>
      <div
        className={`mt-2 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl ${valueClassName}`}
      >
        {value}
      </div>
      {subtext && <div className="mt-1 text-xs text-ink-subtle">{subtext}</div>}
    </div>
  );
}
