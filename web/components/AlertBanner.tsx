import type { ReactNode } from "react";
import type { AlertLevel } from "@/lib/format";

interface AlertBannerProps {
  level: AlertLevel;
  role?: "status" | "alert";
  className?: string;
  children: ReactNode;
}

const LEVEL_STYLES: Record<AlertLevel, string> = {
  confirmed: "border-ok-border bg-ok-soft text-ok-ink",
  unknown: "border-warn-border bg-warn-soft text-warn-ink",
  failed: "border-danger-border bg-danger-soft text-danger-ink",
  info: "border-info-border bg-info-soft text-info-ink",
};

export function AlertBanner({
  level,
  role,
  className = "",
  children,
}: AlertBannerProps) {
  const resolvedRole =
    role ?? (level === "confirmed" || level === "info" ? "status" : "alert");

  return (
    <div
      role={resolvedRole}
      className={`mb-6 rounded-2xl border px-5 py-3 text-sm ${LEVEL_STYLES[level]} ${className}`}
    >
      {children}
    </div>
  );
}
