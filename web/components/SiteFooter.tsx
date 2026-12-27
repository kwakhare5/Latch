"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdapterModeDisplay } from "@/lib/format";

export function SiteFooter() {
  const [adapterMode, setAdapterMode] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ adapter_mode: string }>("/api/overview")
      .then((data) => {
        if (!active) return;
        setAdapterMode(data.adapter_mode);
        setOffline(false);
      })
      .catch(() => {
        if (!active) return;
        setOffline(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const mode = getAdapterModeDisplay(adapterMode, offline);

  return (
    <footer className="border-t border-[#ebebeb] bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-[13px] text-[#737373] sm:px-8">
        <span className="font-semibold text-[#0d0d0d]">Latch</span>
        <span>
          Exactly-once guard for Swiggy Dineout MCP &middot; {mode.label}
        </span>
      </div>
    </footer>
  );
}
