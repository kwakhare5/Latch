"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdapterMode } from "@/components/AdapterModeProvider";
import { getAdapterModeDisplay } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/book", label: "Book" },
  { href: "/ledger", label: "Ledger" },
  { href: "/proof", label: "Proof" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { adapterMode, offline } = useAdapterMode();
  const mode = getAdapterModeDisplay(adapterMode, offline);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-extrabold tracking-[-0.04em] text-ink"
          >
            <svg
              className="h-6 w-6 shrink-0"
              viewBox="0 0 26 26"
              fill="none"
              aria-hidden="true"
            >
              <rect x="1" y="1" width="24" height="24" rx="7" fill="var(--color-ink)" />
              <path
                d="M9.2 12.2V9.8a3.8 3.8 0 0 1 7.6 0v2.4"
                stroke="var(--color-bg)"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <rect x="7.5" y="12.2" width="11" height="7" rx="2" fill="var(--color-bg)" />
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
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                    active
                      ? "bg-surface text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden whitespace-nowrap items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted md:inline-flex">
            <span className={`h-1.5 w-1.5 rounded-full ${mode.dotClass}`} />
            {mode.label}
          </span>
          <Link
            href="/book"
            className="inline-flex whitespace-nowrap items-center justify-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-85"
          >
            Book
          </Link>
        </div>
      </div>

      <nav
        className="flex items-center gap-1 overflow-x-auto border-t border-border px-5 py-2 sm:hidden"
        aria-label="Mobile"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                active ? "bg-ink text-bg" : "text-ink-muted"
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
