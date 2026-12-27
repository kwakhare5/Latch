import Link from "next/link";
import { NotionLogoMark } from "./Icons";

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-white py-14 sm:py-16">
      <div className="container-content">
        <div className="flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 transition-opacity hover:opacity-80"
            >
              <NotionLogoMark className="h-6 w-6" />
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink-strong">
                Latch
              </span>
            </Link>
            <p className="max-w-[320px] text-[14px] leading-relaxed text-ink-muted">
              Exactly-once booking infrastructure for Swiggy Dineout.
            </p>
          </div>

          <nav
            className="flex flex-wrap items-center gap-6 text-[14px] font-medium text-ink-muted"
            aria-label="Footer"
          >
            <Link href="/" className="transition-colors hover:text-ink-strong">
              Overview
            </Link>
            <Link href="/book" className="transition-colors hover:text-ink-strong">
              Book
            </Link>
            <Link href="/ledger" className="transition-colors hover:text-ink-strong">
              Ledger
            </Link>
            <Link href="/proof" className="transition-colors hover:text-ink-strong">
              Proof
            </Link>
          </nav>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-6 text-[13px] text-ink-subtle">
          <span>Latch v1 · Single-gate guard, ledger, and settler.</span>
          <span>Postgres 16 · FastAPI · Next.js</span>
        </div>
      </div>
    </footer>
  );
}
