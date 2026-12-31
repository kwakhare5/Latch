"use client";

import Link from "next/link";
import { LatchLogoMark } from "./Icons";

export function Navbar() {
  return (
    <header className="w-full">
      <div className="container-content grid grid-cols-[auto_1fr_auto] items-center gap-4 py-6">
        <Link
          href="/"
          aria-label="Latch home"
          className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-80"
        >
          <LatchLogoMark className="h-7 w-7" />
          <span className="font-serif text-[18px] font-medium tracking-[-0.01em] text-ink-strong">
            Latch
          </span>
        </Link>

        <nav
          className="flex items-center justify-center gap-6"
          aria-label="Primary"
        >
          <Link
            href="/ledger"
            className="text-[14px] font-medium text-ink-muted transition-colors hover:text-ink-strong"
          >
            Bookings
          </Link>
          <Link
            href="/#faq"
            className="hidden text-[14px] font-medium text-ink-muted transition-colors hover:text-ink-strong sm:inline"
          >
            FAQ
          </Link>
        </nav>

        <Link href="/book" className="btn-sm">
          Book a table
        </Link>
      </div>
    </header>
  );
}
