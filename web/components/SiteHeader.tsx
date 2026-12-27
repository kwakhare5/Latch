"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdapterModeDisplay } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/book", label: "Book" },
  { href: "/ledger", label: "Ledger" },
  { href: "/proof", label: "Proof" },
];

export function SiteHeader() {
  const pathname = usePathname();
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
    <header className="sticky top-0 z-30 border-b border-[#ebebeb] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[19px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]"
          >
            <svg
              className="h-6 w-6 shrink-0"
              viewBox="0 0 26 26"
              fill="none"
              aria-hidden="true"
            >
              <rect x="1" y="1" width="24" height="24" rx="7" fill="#0d0d0d" />
              <path
                d="M9.2 12.2V9.8a3.8 3.8 0 0 1 7.6 0v2.4"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <rect x="7.5" y="12.2" width="11" height="7" rx="2" fill="#ffffff" />
            </svg>
            <span>Latch</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition ${
                    active
                      ? "bg-[#f5f5f5] text-[#0d0d0d]"
                      : "text-[#666666] hover:text-[#0d0d0d]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden whitespace-nowrap items-center gap-1.5 rounded-full bg-[#f5f5f5] px-3 py-1.5 text-[12px] font-semibold text-[#525252] md:inline-flex">
            <span className={`h-1.5 w-1.5 rounded-full ${mode.dotClass}`} />
            {mode.label}
          </span>
          <Link
            href="/proof"
            className="hidden whitespace-nowrap rounded-full px-4 py-2 text-[14px] font-semibold text-[#0d0d0d] transition hover:bg-[#f5f5f5] sm:inline-flex"
          >
            Fault Lab
          </Link>
          <Link
            href="/book"
            className="inline-flex whitespace-nowrap items-center justify-center rounded-full bg-[#0d0d0d] px-4 py-2 text-[14px] font-semibold text-white transition hover:bg-[#262626]"
          >
            Try demo
          </Link>
        </div>
      </div>

      {/* Mobile nav */}
      <nav
        className="flex items-center gap-1 overflow-x-auto border-t border-[#f0f0f0] px-4 py-2 sm:hidden"
        aria-label="Mobile"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold ${
                active ? "bg-[#0d0d0d] text-white" : "text-[#666666]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
