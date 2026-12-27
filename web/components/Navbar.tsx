"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseIcon, MenuIcon, NotionLogoMark } from "./Icons";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/book", label: "Book" },
  { href: "/ledger", label: "Ledger" },
  { href: "/proof", label: "Proof" },
];

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 h-16 w-full transition-colors duration-200 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md border-b border-border-base"
          : "bg-white border-b border-transparent"
      }`}
    >
      <div className="container-wide flex h-full items-center justify-between">
        {/* Left: Latch Logo + Wordmark */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <NotionLogoMark className="h-7 w-7" />
          <span className="text-[18px] font-semibold tracking-[-0.02em] text-ink-strong">
            Latch
          </span>
        </Link>

        {/* Center Nav (Desktop) */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-1.5 text-[14px] font-medium transition-colors ${
                  active
                    ? "bg-surface-neutral text-ink-strong"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink-strong"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right CTA (Desktop) */}
        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/proof"
            className={`btn-sm ${
              scrolled
                ? "bg-black text-white hover:bg-[rgba(0,0,0,0.8)]"
                : "bg-[rgba(0,0,0,0.06)] text-ink-strong hover:bg-[rgba(0,0,0,0.1)]"
            }`}
          >
            Try Proof Lab
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/proof"
            className="btn-sm bg-black text-white"
          >
            Proof Lab
          </Link>
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-surface-neutral"
          >
            {mobileOpen ? (
              <CloseIcon className="h-5 w-5" />
            ) : (
              <MenuIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-b border-border-base bg-white px-5 pb-5 pt-2 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-[15px] font-medium ${
                    active
                      ? "bg-surface-neutral text-ink-strong"
                      : "text-ink-muted hover:bg-surface-muted"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
