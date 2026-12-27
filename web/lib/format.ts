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

export function getAdapterModeDisplay(
  mode: string | null,
  offline: boolean
): AdapterModeState {
  if (offline) {
    return { label: "Offline", dotClass: "bg-[#a3a3a3]" };
  }
  if (!mode) {
    return { label: "Connecting", dotClass: "bg-[#d4d4d4]" };
  }
  if (mode === "dineout") {
    return { label: "Live Mode", dotClass: "bg-amber-500 animate-pulse-dot" };
  }
  if (mode === "stub") {
    return { label: "Stub Mode", dotClass: "bg-emerald-500 animate-pulse-dot" };
  }
  return { label: mode, dotClass: "bg-[#737373]" };
}
