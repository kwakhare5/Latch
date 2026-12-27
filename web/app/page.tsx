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
    <div className="bg-white">
      {/* Centered Editorial Hero (Mobbin-style rhythm) */}
      <section className="mx-auto max-w-[1280px] px-5 pt-20 pb-14 text-center sm:px-8 sm:pt-28 sm:pb-20">
        <div className="animate-fade-up mx-auto max-w-[820px]">
          <span className="mb-7 inline-flex items-center gap-2 rounded-full bg-[#f5f5f5] px-4 py-1.5 text-[13px] font-semibold text-[#525252]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-dot" />
            Built for Swiggy Dineout MCP
          </span>

          <h1 className="mb-6 text-[44px] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#0d0d0d] sm:text-[68px] lg:text-[76px]">
            Book once.
            <br />
            Never twice.
          </h1>

          <p className="mx-auto mb-9 max-w-[560px] text-[17px] leading-[1.55] text-[#666666] sm:text-[19px]">
            MCP agents double-book and lose receipts. Latch puts an exactly-once
            Guard, permanent Ledger, and automatic Settler in front of every call.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/book"
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#0d0d0d] px-7 text-[15px] font-semibold text-white transition hover:bg-[#262626]"
            >
              Try demo for free
            </Link>
            <Link
              href="/proof"
              className="inline-flex h-12 items-center justify-center rounded-full border border-[#e5e5e5] bg-white px-7 text-[15px] font-semibold text-[#0d0d0d] transition hover:bg-[#f5f5f5]"
            >
              Run fault lab &rarr;
            </Link>
          </div>
        </div>

        {/* Gallery Showcase Grid (Mobbin-style floating UI cards) */}
        <div className="mt-16 grid gap-4 text-left sm:mt-20 md:grid-cols-3">
          {/* Card 1: Guard Lock */}
          <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6 transition hover:bg-[#f2f2f2]">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#737373]">
                01 &middot; Guard
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0d0d0d] shadow-xs">
                1.0 calls
              </span>
            </div>
            <div className="rounded-2xl border border-[#e8e8e8] bg-white p-4 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.08)]">
              <div className="mb-3 flex items-center justify-between text-[12px]">
                <span className="font-mono text-[#737373]">idemp-7a4f</span>
                <span className="rounded-full bg-[#f5f5f5] px-2 py-0.5 font-semibold text-[#0d0d0d]">
                  LOCKED
                </span>
              </div>
              <div className="space-y-2 text-[13px]">
                <div className="flex items-center justify-between rounded-xl bg-[#f7f7f7] px-3 py-2">
                  <span className="font-semibold text-[#0d0d0d]">Tap #1</span>
                  <span className="font-mono text-[11px] text-emerald-700">
                    &#10003; sent
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f7f7f7] px-3 py-2">
                  <span className="font-semibold text-[#737373]">Tap #2</span>
                  <span className="font-mono text-[11px] text-[#737373]">
                    blocked
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-5 text-[14px] leading-relaxed text-[#666666]">
              Writes <span className="font-mono text-[12px] text-[#0d0d0d]">pending</span>{" "}
              to Postgres before calling the provider.
            </p>
          </div>

          {/* Card 2: Dark Ledger Trace (Focal Center Card) */}
          <div className="rounded-3xl border border-[#1f1f1f] bg-[#0d0d0d] p-6 text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.35)]">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#a3a3a3]">
                02 &middot; Ledger
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
                Permanent
              </span>
            </div>
            <div className="space-y-2.5 font-mono text-[12px]">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
                <span className="text-white/90">ord_92a1</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">
                  confirmed
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
                <span className="text-white/90">ord_41c8</span>
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-300">
                  unknown
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
                <span className="text-white/60">no orderId</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-amber-200">
                  needs_human
                </span>
              </div>
            </div>
            <p className="mt-5 text-[14px] leading-relaxed text-[#a3a3a3]">
              Every attempt saved forever. Opening the Ledger makes zero provider calls.
            </p>
          </div>

          {/* Card 3: Settler Recovery */}
          <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6 transition hover:bg-[#f2f2f2]">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#737373]">
                03 &middot; Settler
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0d0d0d] shadow-xs">
                0 retries
              </span>
            </div>
            <div className="rounded-2xl border border-[#e8e8e8] bg-white p-4 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.08)]">
              <div className="mb-3 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#0d0d0d]">Backoff schedule</span>
                <span className="font-mono text-[#737373]">max 7</span>
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                <span className="rounded-full bg-[#0d0d0d] px-2.5 py-1 text-white">10s</span>
                <span className="rounded-full bg-[#f5f5f5] px-2.5 py-1 text-[#525252]">30s</span>
                <span className="rounded-full bg-[#f5f5f5] px-2.5 py-1 text-[#525252]">1m</span>
                <span className="rounded-full bg-[#f5f5f5] px-2.5 py-1 text-[#525252]">2m</span>
              </div>
              <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800">
                Checking — don&apos;t book again.
              </div>
            </div>
            <p className="mt-5 text-[14px] leading-relaxed text-[#666666]">
              Status-only checks settle timeouts automatically and honor{" "}
              <span className="font-mono text-[12px] text-[#0d0d0d]">Retry-After</span>.
            </p>
          </div>
        </div>
      </section>

      {/* Monochrome Stats Strip */}
      <section className="border-y border-[#ebebeb] bg-[#fafafa] py-16">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-[0.08em] text-[#737373]">
                Live Postgres Proof
              </div>
              <h2 className="text-[32px] font-extrabold tracking-[-0.035em] text-[#0d0d0d] sm:text-[40px]">
                Real numbers. Zero mocks.
              </h2>
            </div>
            <p className="text-[14px] text-[#666666]">
              {offline
                ? "Start FastAPI on port 8000 to stream live metrics."
                : "Queried directly from your local actions table."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 tabular-nums lg:grid-cols-4">
            <div className="rounded-2xl border border-[#ebebeb] bg-white p-6">
              <div className="text-[13px] font-semibold text-[#737373]">Confirmed</div>
              <div className="mt-2 text-[42px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
                {metrics ? metrics.confirmed : "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-[#ebebeb] bg-white p-6">
              <div className="text-[13px] font-semibold text-[#737373]">Unknown rate</div>
              <div className="mt-2 text-[42px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
                {unknownPct}
              </div>
            </div>
            <div className="rounded-2xl border border-[#ebebeb] bg-white p-6">
              <div className="text-[13px] font-semibold text-[#737373]">Needs human</div>
              <div className="mt-2 text-[42px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
                {metrics ? metrics.needs_human : "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-[#ebebeb] bg-white p-6">
              <div className="text-[13px] font-semibold text-[#737373]">Total attempts</div>
              <div className="mt-2 text-[42px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
                {metrics ? metrics.total_actions : "—"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Architecture Flow */}
      <section className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-[32px] font-extrabold tracking-[-0.035em] text-[#0d0d0d] sm:text-[42px]">
            One gate. Every booking.
          </h2>
          <p className="mx-auto mt-3 max-w-[520px] text-[16px] text-[#666666]">
            Manual buttons and AI chat route through the exact same Guard boundary.
          </p>
        </div>

        <div className="overflow-x-auto rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-8">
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
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0d0d0d" />
              </marker>
            </defs>
            <rect x="8" y="24" width="136" height="72" rx="18" fill="#ffffff" stroke="#e5e5e5" strokeWidth="1.5" />
            <text x="76" y="56" textAnchor="middle" fill="#0d0d0d" fontSize="14" fontWeight="800">User / Agent</text>
            <text x="76" y="75" textAnchor="middle" fill="#737373" fontSize="11">Web or Chat</text>

            <line className="flow-line" x1="146" y1="60" x2="176" y2="60" stroke="#0d0d0d" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="180" y="24" width="132" height="72" rx="18" fill="#0d0d0d" />
            <text x="246" y="56" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="800">Guard</text>
            <text x="246" y="75" textAnchor="middle" fill="#a3a3a3" fontSize="11">Single gate</text>

            <line className="flow-line" x1="314" y1="60" x2="344" y2="60" stroke="#0d0d0d" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="348" y="24" width="132" height="72" rx="18" fill="#ffffff" stroke="#e5e5e5" strokeWidth="1.5" />
            <text x="414" y="56" textAnchor="middle" fill="#0d0d0d" fontSize="14" fontWeight="800">Ledger</text>
            <text x="414" y="75" textAnchor="middle" fill="#737373" fontSize="11">Postgres</text>

            <line className="flow-line" x1="482" y1="60" x2="512" y2="60" stroke="#0d0d0d" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="516" y="24" width="132" height="72" rx="18" fill="#ffffff" stroke="#e5e5e5" strokeWidth="1.5" />
            <text x="582" y="56" textAnchor="middle" fill="#0d0d0d" fontSize="14" fontWeight="800">Settler</text>
            <text x="582" y="75" textAnchor="middle" fill="#737373" fontSize="11">Status only</text>

            <line className="flow-line" x1="650" y1="60" x2="680" y2="60" stroke="#0d0d0d" strokeWidth="1.8" markerEnd="url(#arr-mono)" />

            <rect x="684" y="24" width="128" height="72" rx="18" fill="#ffffff" stroke="#e5e5e5" strokeWidth="1.5" />
            <text x="748" y="56" textAnchor="middle" fill="#0d0d0d" fontSize="14" fontWeight="800">Adapter</text>
            <text x="748" y="75" textAnchor="middle" fill="#737373" fontSize="11">Stub / Dineout</text>
          </svg>
        </div>

        {/* Bottom CTA */}
        <div className="mt-16 rounded-[32px] bg-[#0d0d0d] px-6 py-16 text-center text-white sm:px-12">
          <h2 className="text-[32px] font-extrabold tracking-[-0.04em] sm:text-[48px]">
            Try breaking it yourself.
          </h2>
          <p className="mx-auto mt-3 max-w-[460px] text-[16px] text-[#a3a3a3]">
            Fire double-taps, timeouts, and crashes against the local Stub adapter. Zero
            money spent.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/proof"
              className="inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-[15px] font-semibold text-[#0d0d0d] transition hover:bg-[#e5e5e5]"
            >
              Open Fault Lab
            </Link>
            <Link
              href="/ledger"
              className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 px-7 text-[15px] font-semibold text-white transition hover:bg-white/10"
            >
              View Ledger
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
