import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full border-t border-border-subtle bg-surface-muted">
      <div className="container-content flex flex-wrap items-center gap-x-6 gap-y-3 py-12 text-[14px] text-ink-muted">
        <span>&copy; 2026 Latch</span>
        <Link href="/" className="transition-colors hover:text-ink-strong">
          Home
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
