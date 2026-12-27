export type AdapterMode = "stub" | "dineout";

export type AlertLevel = "confirmed" | "unknown" | "failed" | "info";

export type AdapterModeState = {
  label: string;
  dotClass: string;
};

export function formatPercent(
  rate: number | null | undefined,
  hasMetrics = false
): string {
  if (rate != null) {
    return `${(rate * 100).toFixed(1)}%`;
  }
  return hasMetrics ? "0.0%" : "—";
}

export function formatTimestamp(iso: string): string {
  return iso.slice(0, 19).replace("T", " ");
}

export function toAlertLevel(level: string): AlertLevel {
  if (level === "confirmed" || level === "failed" || level === "info") {
    return level;
  }
  return "unknown";
}

export function getAdapterModeDisplay(
  mode: AdapterMode | null,
  offline: boolean
): AdapterModeState {
  if (offline) {
    return { label: "Offline", dotClass: "bg-danger-dot" };
  }
  if (!mode) {
    return { label: "Connecting", dotClass: "bg-ink-inverse" };
  }
  if (mode === "dineout") {
    return { label: "Live Mode", dotClass: "bg-info-dot animate-pulse-dot" };
  }
  return { label: "Stub Mode", dotClass: "bg-ok-dot animate-pulse-dot" };
}
