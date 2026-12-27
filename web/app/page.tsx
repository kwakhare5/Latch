"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, type ProofMetrics } from "@/lib/api";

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

  const unknownPct =
    metrics && metrics.unknown_rate !== null
      ? `${(metrics.unknown_rate * 100).toFixed(1)}%`
      : metrics
        ? "0.0%"
        : "—";

  return (
    <div>
      {/* Hero Band */}
      <section className="hero-bg border-b border-zinc-200 py-16 lg:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="animate-fade-up">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-900 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse-dot" />
              Swiggy Dineout MCP &middot; v1
            </span>
            <h1 className="mb-5 text-4xl font-extrabold leading-[1.03] tracking-[-0.045em] text-zinc-950 sm:text-6xl">
              Book once.
              <br />
              <span className="text-blue-600">Never twice.</span>
            </h1>
            <p className="mb-8 max-w-lg text-[17px] leading-relaxed text-zinc-600">
              MCP agents double-book and lose receipts. Latch puts an exactly-once
              Guard, permanent Ledger, and automatic Settler in front of Swiggy Dineout.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/book"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_-8px_rgba(37,99,235,0.65)] transition hover:bg-blue-700"
              >
                Try the Demo &rarr;
              </Link>
              <Link
                href="/proof"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-bold text-zinc-900 shadow-xs transition hover:bg-zinc-50"
              >
                Run Fault Tests
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-5 text-[13px] font-semibold text-zinc-500">
              <span>&#10003; Write-ahead Postgres lock</span>
              <span>&#10003; Zero blind retries</span>
              <span>&#10003; Status-only recovery</span>
            </div>
          </div>

          {/* Dark Guard Trace Card */}
          <div className="animate-fade-up overflow-hidden rounded-2xl border border-white/10 bg-[#0b0f19] text-slate-50 shadow-[0_28px_70px_-20px_rgba(11,15,25,0.5)]">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-3">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              </div>
              <span className="font-mono text-xs text-slate-400">
                guard.trace / idemp-7a4f
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
                LIVE
              </span>
            </div>
            <div className="grid gap-2.5 p-4">
              <div className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5">
                <span className="font-mono text-[11px] text-slate-400">00.00s</span>
                <div>
                  <div className="text-[13px] font-semibold text-white">Intent locked</div>
                  <div className="font-mono text-[11px] text-slate-400">
                    INSERT actions &middot; status=pending
                  </div>
                </div>
                <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-blue-300">
                  COMMITTED
                </span>
              </div>

              <div className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5">
                <span className="font-mono text-[11px] text-slate-400">00.02s</span>
                <div>
                  <div className="text-[13px] font-semibold text-white">
                    Duplicate tap blocked
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    UNIQUE active intent index hit
                  </div>
                </div>
                <span className="rounded-full bg-slate-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-300">
                  0 CALLS
                </span>
              </div>

              <div className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5">
                <span className="font-mono text-[11px] text-slate-400">04.10s</span>
                <div>
                  <div className="text-[13px] font-semibold text-white">
                    Provider timed out
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    orderId=ord_92a1 &middot; 0 blind retries
                  </div>
                </div>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                  UNKNOWN
                </span>
              </div>

              <div className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5">
                <span className="font-mono text-[11px] text-slate-400">14.12s</span>
                <div>
                  <div className="text-[13px] font-semibold text-white">
                    Settler checked status
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    get_booking_status(ord_92a1)
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                  &#10003; CONFIRMED
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two MCP Problems */}
      <section className="border-b border-zinc-200 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-xl">
            <div className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-600">
              Why Latch
            </div>
            <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-zinc-950">
              Two gaps in booking MCPs
            </h2>
            <p className="text-zinc-600">
              Real Swiggy Dineout tools have no safety net on flaky networks.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <article className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 font-mono text-sm font-extrabold text-red-700">
                01
              </div>
              <h3 className="mb-2 text-lg font-bold text-zinc-950">
                No idempotency key
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600">
                Retry <span className="font-mono text-xs text-zinc-800">book_table</span>{" "}
                after a timeout and you risk two tables or two charges. Latch locks one
                intent to at most one call.
              </p>
            </article>
            <article className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 font-mono text-sm font-extrabold text-amber-700">
                02
              </div>
              <h3 className="mb-2 text-lg font-bold text-zinc-950">
                No list bookings tool
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600">
                Lose the <span className="font-mono text-xs text-zinc-800">orderId</span>{" "}
                and the receipt is gone. Latch saves every attempt to Postgres before the
                call leaves your server.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Architecture Flow */}
      <section className="border-b border-zinc-200 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-xl">
            <div className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-600">
              How It Works
            </div>
            <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-zinc-950">
              Write first. Call once. Settle safely.
            </h2>
            <p className="text-zinc-600">
              One single gate stands between every button or AI chat call and the provider.
            </p>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white p-7 shadow-xs">
            <svg
              className="block h-auto w-full min-w-[640px]"
              viewBox="0 0 820 132"
              fill="none"
              role="img"
              aria-label="User or AI Agent to Guard to Ledger to Settler to Adapter"
            >
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
                </marker>
              </defs>
              <rect x="8" y="28" width="136" height="72" rx="12" fill="#fafafa" stroke="#d4d4d8" strokeWidth="1.5" />
              <text x="76" y="60" textAnchor="middle" fill="#09090b" fontSize="14" fontWeight="800">User / Agent</text>
              <text x="76" y="80" textAnchor="middle" fill="#52525b" fontSize="11">Web or Chat</text>

              <line className="flow-line" x1="146" y1="64" x2="176" y2="64" stroke="#2563eb" strokeWidth="2" markerEnd="url(#arrow)" />

              <rect x="180" y="28" width="132" height="72" rx="12" fill="#eff6ff" stroke="#2563eb" strokeWidth="2" />
              <text x="246" y="60" textAnchor="middle" fill="#1d4ed8" fontSize="14" fontWeight="800">Guard</text>
              <text x="246" y="80" textAnchor="middle" fill="#1e40af" fontSize="11">Single write gate</text>

              <line className="flow-line" x1="314" y1="64" x2="344" y2="64" stroke="#2563eb" strokeWidth="2" markerEnd="url(#arrow)" />

              <rect x="348" y="28" width="132" height="72" rx="12" fill="#fafafa" stroke="#d4d4d8" strokeWidth="1.5" />
              <text x="414" y="60" textAnchor="middle" fill="#09090b" fontSize="14" fontWeight="800">Ledger</text>
              <text x="414" y="80" textAnchor="middle" fill="#52525b" fontSize="11">Postgres history</text>

              <line className="flow-line" x1="482" y1="64" x2="512" y2="64" stroke="#2563eb" strokeWidth="2" markerEnd="url(#arrow)" />

              <rect x="516" y="28" width="132" height="72" rx="12" fill="#fffbeb" stroke="#d97706" strokeWidth="1.5" />
              <text x="582" y="60" textAnchor="middle" fill="#b45309" fontSize="14" fontWeight="800">Settler</text>
              <text x="582" y="80" textAnchor="middle" fill="#92400e" fontSize="11">Status-only checks</text>

              <line className="flow-line" x1="650" y1="64" x2="680" y2="64" stroke="#2563eb" strokeWidth="2" markerEnd="url(#arrow)" />

              <rect x="684" y="28" width="128" height="72" rx="12" fill="#0b0f19" stroke="#0b0f19" strokeWidth="1.5" />
              <text x="748" y="60" textAnchor="middle" fill="#f8fafc" fontSize="14" fontWeight="800">Adapter</text>
              <text x="748" y="80" textAnchor="middle" fill="#94a3b8" fontSize="11">Stub or Dineout</text>
            </svg>
          </div>
        </div>
      </section>

      {/* Dark Live Proof Band */}
      <section className="dark-band-bg py-20 text-slate-50">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-xl">
            <div className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-400">
              Live Proof (SQL)
            </div>
            <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-white">
              Don&apos;t trust claims. Inspect the ledger.
            </h2>
            <p className="text-slate-400">
              {offline
                ? "Start local FastAPI on port 8000 to stream live Postgres metrics."
                : "Every number below is queried directly from local Postgres right now."}
            </p>
          </div>

          <div className="mb-8 grid gap-4 tabular-nums sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-5">
              <div className="text-xs font-semibold text-slate-400">Confirmed bookings</div>
              <div className="mt-1.5 text-4xl font-extrabold tracking-tight text-emerald-400">
                {metrics ? metrics.confirmed : "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-5">
              <div className="text-xs font-semibold text-slate-400">Unknown rate</div>
              <div className="mt-1.5 text-4xl font-extrabold tracking-tight text-amber-400">
                {unknownPct}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-5">
              <div className="text-xs font-semibold text-slate-400">Needs human</div>
              <div className="mt-1.5 text-4xl font-extrabold tracking-tight text-amber-400">
                {metrics ? metrics.needs_human : "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-5">
              <div className="text-xs font-semibold text-slate-400">Total attempts</div>
              <div className="mt-1.5 text-4xl font-extrabold tracking-tight text-white">
                {metrics ? metrics.total_actions : "—"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/proof"
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_-8px_rgba(37,99,235,0.65)] transition hover:bg-blue-700"
            >
              Open Fault Lab (3 Live Demos) &rarr;
            </Link>
            <Link
              href="/ledger"
              className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
            >
              Inspect Ledger
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
