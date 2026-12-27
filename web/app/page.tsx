"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatCard } from "@/components/StatCard";
import { apiFetch, type ProofMetrics } from "@/lib/api";
import { formatPercent } from "@/lib/format";

export default function LandingPage() {
  const [metrics, setMetrics] = useState<ProofMetrics | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    apiFetch<{ adapter_mode: string; metrics: ProofMetrics }>("/api/overview")
      .then((data) => {
        setMetrics(data.metrics);
        setOffline(false);
      })
      .catch(() => setOffline(true));
  }, []);

  const unknownPct = formatPercent(metrics?.unknown_rate, Boolean(metrics));

  return (
    <div className="bg-bg">
      <section className="mx-auto max-w-[1200px] px-5 py-16 text-center sm:px-8">
        <div className="animate-fade-up mx-auto max-w-2xl">
          <h1 className="text-5xl font-extrabold leading-[1.02] tracking-[-0.045em] text-ink sm:text-7xl">
            Book once.
            <br />
            Never twice.
          </h1>

          <p className="mx-auto mt-6 max-w-md text-base leading-relaxed text-ink-muted">
            AI agents double-book and drop receipts. Latch stops both.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/book"
              className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-bg transition hover:opacity-85"
            >
              Try demo
            </Link>
            <Link
              href="/proof"
              className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-bg px-6 text-sm font-semibold text-ink transition hover:bg-surface"
            >
              Break it →
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-4 text-left md:grid-cols-3">
          <article className="rounded-2xl border border-border bg-surface p-6">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
              01 · Guard
            </div>
            <h2 className="mt-3 text-lg font-bold tracking-[-0.02em] text-ink">
              Writes first. Blocks duplicates.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Saves <span className="font-mono text-xs text-info">pending</span> in Postgres before any booking call.
            </p>
          </article>

          <article className="rounded-2xl border border-inverse-border bg-ink p-6 text-bg">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-inverse">
              02 · Ledger
            </div>
            <h2 className="mt-3 text-lg font-bold tracking-[-0.02em] text-bg">
              Every attempt saved.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-inverse">
              Permanent history. Opening the Ledger makes zero provider calls.
            </p>
          </article>

          <article className="rounded-2xl border border-border bg-surface p-6">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
              03 · Settler
            </div>
            <h2 className="mt-3 text-lg font-bold tracking-[-0.02em] text-ink">
              Settles by status only.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Never retries <span className="font-mono text-xs text-warn">unknown</span> blindly. Honors Retry-After.
            </p>
          </article>
        </div>
      </section>

      <section className="border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                Live Proof
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
                Real numbers. Zero mocks.
              </h2>
            </div>
            <p className="text-sm text-ink-muted">
              {offline ? "Backend offline." : "Straight from Postgres."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 tabular-nums lg:grid-cols-4">
            <StatCard
              label="Confirmed"
              value={metrics ? metrics.confirmed : "—"}
              valueClassName="text-ok"
            />
            <StatCard label="Unknown rate" value={unknownPct} />
            <StatCard
              label="Needs human"
              value={metrics ? metrics.needs_human : "—"}
              valueClassName="text-warn"
            />
            <StatCard
              label="Total Actions"
              value={metrics ? metrics.total_actions : "—"}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
            One gate. Every call.
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Web and AI chat hit the same Guard.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-surface p-6">
          <svg
            className="block h-auto w-full min-w-[640px]"
            viewBox="0 0 820 120"
            fill="none"
            role="img"
            aria-label="User or Agent to Guard to Ledger to Settler to Adapter"
          >
            <defs>
              <marker
                id="arr-mono"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-ink)" />
              </marker>
            </defs>
            <rect x="8" y="24" width="136" height="72" rx="16" fill="var(--color-bg)" stroke="var(--color-border)" strokeWidth="1.5" />
            <text x="76" y="56" textAnchor="middle" fill="var(--color-ink)" fontSize="14" fontWeight="800">User / Agent</text>
            <text x="76" y="75" textAnchor="middle" fill="var(--color-ink-subtle)" fontSize="12">Web or Chat</text>

            <line className="flow-line" x1="146" y1="60" x2="176" y2="60" stroke="var(--color-ink)" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="180" y="24" width="132" height="72" rx="16" fill="var(--color-ink)" />
            <text x="246" y="56" textAnchor="middle" fill="var(--color-bg)" fontSize="14" fontWeight="800">Guard</text>
            <text x="246" y="75" textAnchor="middle" fill="var(--color-ink-inverse)" fontSize="12">Single gate</text>

            <line className="flow-line" x1="314" y1="60" x2="344" y2="60" stroke="var(--color-ink)" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="348" y="24" width="132" height="72" rx="16" fill="var(--color-bg)" stroke="var(--color-border)" strokeWidth="1.5" />
            <text x="414" y="56" textAnchor="middle" fill="var(--color-ink)" fontSize="14" fontWeight="800">Ledger</text>
            <text x="414" y="75" textAnchor="middle" fill="var(--color-ink-subtle)" fontSize="12">Postgres</text>

            <line className="flow-line" x1="482" y1="60" x2="512" y2="60" stroke="var(--color-ink)" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="516" y="24" width="132" height="72" rx="16" fill="var(--color-bg)" stroke="var(--color-border)" strokeWidth="1.5" />
            <text x="582" y="56" textAnchor="middle" fill="var(--color-ink)" fontSize="14" fontWeight="800">Settler</text>
            <text x="582" y="75" textAnchor="middle" fill="var(--color-ink-subtle)" fontSize="12">Status only</text>

            <line className="flow-line" x1="650" y1="60" x2="680" y2="60" stroke="var(--color-ink)" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="684" y="24" width="128" height="72" rx="16" fill="var(--color-bg)" stroke="var(--color-border)" strokeWidth="1.5" />
            <text x="748" y="56" textAnchor="middle" fill="var(--color-ink)" fontSize="14" fontWeight="800">Adapter</text>
            <text x="748" y="75" textAnchor="middle" fill="var(--color-ink-subtle)" fontSize="12">Stub / Dineout</text>
          </svg>
        </div>

        <div className="mt-16 rounded-2xl bg-ink px-6 py-16 text-center text-bg">
          <h2 className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
            Try breaking it.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-inverse">
            Double-taps, timeouts, crashes. Zero money spent.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/proof"
              className="inline-flex h-12 items-center justify-center rounded-full bg-bg px-6 text-sm font-semibold text-ink transition hover:bg-surface-hover"
            >
              Fault Lab
            </Link>
            <Link
              href="/ledger"
              className="inline-flex h-12 items-center justify-center rounded-full border border-inverse-border px-6 text-sm font-semibold text-bg transition hover:bg-inverse-border"
            >
              Ledger
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
