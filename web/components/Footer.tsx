import Link from "next/link";

export function Footer() {
  return (
    <footer className="container-content pb-12">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] bg-surface-muted px-6 py-5 text-[13px] text-ink-muted">
        <span>&copy; 2026 Latch</span>
        <Link href="/" className="transition-colors hover:text-ink-strong">
          Home
        </Link>
        <Link href="/demo" className="transition-colors hover:text-ink-strong">
          Demo
        </Link>
        <Link
          href="/ledger"
          className="transition-colors hover:text-ink-strong"
        >
          Bookings
        </Link>
        <Link
          href="/#faq"
          className="transition-colors hover:text-ink-strong"
        >
          FAQ
        </Link>
        <Link href="/book" className="transition-colors hover:text-ink-strong">
          Book a table
        </Link>
        <a
          href="https://github.com/kwakhare5/Latch"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-ink-strong"
        >
          GitHub
        </a>
        <span className="ml-auto text-ink-subtle">
          Swiggy Dineout Help &middot; 080-67466729
        </span>
      </div>
    </footer>
  );
}
