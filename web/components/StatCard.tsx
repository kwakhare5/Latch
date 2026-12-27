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
  valueClassName = "text-[#0d0d0d]",
}: StatCardProps) {
  const cardClass =
    variant === "muted"
      ? "rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6"
      : "rounded-2xl border border-[#ebebeb] bg-white p-6";
  const valueSizeClass = variant === "muted" ? "text-[38px]" : "text-[42px]";

  return (
    <div className={cardClass}>
      <div className="text-[13px] font-semibold text-[#737373]">{label}</div>
      <div
        className={`mt-2 ${valueSizeClass} font-extrabold tracking-[-0.04em] ${valueClassName}`}
      >
        {value}
      </div>
      {subtext && <div className="mt-1 text-[12px] text-[#737373]">{subtext}</div>}
    </div>
  );
}
