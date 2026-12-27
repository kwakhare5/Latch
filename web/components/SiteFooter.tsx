"use client";

import { useAdapterMode } from "@/components/AdapterModeProvider";
import { getAdapterModeDisplay } from "@/lib/format";

export function SiteFooter() {
  const { adapterMode, offline } = useAdapterMode();
  const mode = getAdapterModeDisplay(adapterMode, offline);

  return (
    <footer className="border-t border-border bg-bg">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-ink-subtle sm:px-8">
        <span className="font-semibold text-ink">Latch</span>
        <span>Book once. Never twice. · {mode.label}</span>
      </div>
    </footer>
  );
}
