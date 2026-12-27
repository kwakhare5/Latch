"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/book", label: "Book" },
  { href: "/ledger", label: "Ledger" },
  { href: "/proof", label: "Proof & Demo" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#fafafa]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3.5">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[17px] font-extrabold tracking-tight text-zinc-950"
        >
          <svg
            className="h-[26px] w-[26px] shrink-0"
            viewBox="0 0 26 26"
            fill="none"
            aria-hidden="true"
          >
            <rect x="1" y="1" width="24" height="24" rx="7" fill="#09090b" />
            <path
              d="M9.2 12V9.6a3.8 3.8 0 0 1 7.6 0V12"
              stroke="#f8fafc"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect x="7.5" y="12" width="11" height="7.5" rx="2.2" fill="#2563eb" />
          </svg>
          <span>Latch</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-zinc-600 shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-dot" />
            Stub Mode
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  active
                    ? "border border-zinc-200 bg-white text-zinc-950 shadow-xs"
                    : "border border-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
