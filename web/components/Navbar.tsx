"use client";

import Link from "next/link";
import { LatchLogoMark } from "./Icons";

export function Navbar() {
  return (
    <header className="w-full">
      <div className="container-content flex items-center justify-between py-6">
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

        <nav className="flex items-center gap-5" aria-label="Primary">
          <Link
            href="/demo"
            className="hidden text-[14px] font-medium text-ink-muted transition-colors hover:text-ink-strong sm:inline"
          >
            Demo
          </Link>
          <Link
            href="/ledger"
            className="hidden text-[14px] font-medium text-ink-muted transition-colors hover:text-ink-strong sm:inline"
          >
            Bookings
          </Link>
          <Link
            href="/#faq"
            className="hidden text-[14px] font-medium text-ink-muted transition-colors hover:text-ink-strong sm:inline"
          >
            FAQ
          </Link>
          <Link href="/book" className="btn-sm">
            Book a table
          </Link>
        </nav>
      </div>
    </header>
  );
}
