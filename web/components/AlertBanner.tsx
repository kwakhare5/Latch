import type { ReactNode } from "react";

export type AlertLevel = "confirmed" | "unknown" | "failed";

interface AlertBannerProps {
  level: AlertLevel;
  role?: "status" | "alert";
  className?: string;
  children: ReactNode;
}

const LEVEL_STYLES: Record<AlertLevel, string> = {
  confirmed: "border-emerald-200 bg-emerald-50 text-emerald-900",
  unknown: "border-amber-200 bg-amber-50 text-amber-900",
  failed: "border-red-200 bg-red-50 text-red-900",
};

export function AlertBanner({
  level,
  role,
  className = "",
  children,
}: AlertBannerProps) {
  const resolvedRole = role ?? (level === "confirmed" ? "status" : "alert");

  return (
    <div
      role={resolvedRole}
      className={`mb-6 rounded-2xl border px-5 py-3.5 text-[14px] ${LEVEL_STYLES[level]} ${className}`}
    >
      {children}
    </div>
  );
}
