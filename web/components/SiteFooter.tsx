"use client";

import { useAdapterMode } from "@/components/AdapterModeProvider";
import { getAdapterModeDisplay } from "@/lib/format";

export function SiteFooter() {
  const { adapterMode, offline } = useAdapterMode();
  const mode = getAdapterModeDisplay(adapterMode, offline);

  return (
    <footer className="border-t border-[#ebebeb] bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-[13px] text-[#737373] sm:px-8">
        <span className="font-semibold text-[#0d0d0d]">Latch</span>
        <span>Book once. Never twice. &middot; {mode.label}</span>
      </div>
    </footer>
  );
}
