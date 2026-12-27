"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { CheckCircleIcon, NotionLogoMark } from "@/components/Icons";
import { api, type OverviewResponse } from "@/lib/api";
import { formatPercent, formatSeconds } from "@/lib/format";

const PROBLEMS = [
  {
    title: "Double taps.",
    body: "One retry shouldn\u2019t book two tables.",
  },
  {
    title: "Timeouts.",
    body: "Unknown state beats blind retries.",
  },
  {
    title: "Ghost bookings.",
    body: "Postgres knows before you click again.",
  },
];

const PIPELINE = [
  {
    step: "01",
    name: "Guard",
    desc: "Locks the key before Swiggy is called.",
    badge: "bg-[#fff2e2] text-[#a65300]",
  },
  {
    step: "02",
    name: "Ledger",
    desc: "Records every attempt forever.",
    badge: "bg-[#e8f5eb] text-[#14832b]",
  },
  {
    step: "03",
    name: "Settler",
    desc: "Resolves unknown rows with zero duplicates.",
    badge: "bg-surface-neutral text-ink-muted",
  },
];

export default function HomePage() {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .overview()
      .then((data) => {
        if (active) {
          setOverview(data);
          setOffline(false);
        }
      })
      .catch(() => {
        if (active) setOffline(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const m = overview?.metrics;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main>
        {/* Hero */}
        <section className="container-wide pb-16 pt-12 sm:pt-16 lg:pb-20 lg:pt-18">
          <div className="mx-auto max-w-[700px] text-center">
            <h1 className="text-display">Book once. Never twice.</h1>
            <p className="text-deck mx-auto mt-4 max-w-[500px]">
              An idempotent guard, permanent ledger, and auto-settler for Swiggy
              Dineout.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/proof" className="btn-primary">
                Open Proof Lab
              </Link>
              <Link href="/book" className="btn-secondary">
                Book a table
              </Link>
            </div>
          </div>

          {/* Live Postgres Showcase Card */}
          <div
            className="mx-auto mt-14 max-w-[1060px] rounded-2xl border border-border-base bg-surface-muted p-6 sm:p-8"
            style={{ boxShadow: "var(--shadow-tatami-200)" }}
          >
            <div className="rounded-xl border border-border-base bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-5">
                <div className="flex items-center gap-2.5">
                  <NotionLogoMark className="h-6 w-6" />
                  <span className="text-[15px] font-semibold text-ink-strong">
                    Live Postgres Ledger
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${
                    offline
                      ? "bg-[#fef2f2] text-[#b91c1c]"
                      : overview
                      ? "bg-status-success-soft text-status-success"
                      : "bg-surface-neutral text-ink-muted"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      offline
                        ? "bg-status-error"
                        : overview
                        ? "bg-status-success"
                        : "bg-accent"
                    }`}
                  />
                  {offline
                    ? "Backend offline"
                    : overview
                    ? `Mode: ${overview.adapter_mode}`
                    : "Connecting..."}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: "Total actions", value: m ? String(m.total_actions) : "—" },
                  { label: "Confirmed", value: m ? String(m.confirmed) : "—" },
                  { label: "Unknown rate", value: m ? formatPercent(m.unknown_rate) : "—" },
                  { label: "Median settle", value: m ? formatSeconds(m.median_settle_seconds) : "—" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border-subtle bg-surface-muted p-4"
                  >
                    <div className="text-[12px] font-medium text-ink-muted">
                      {stat.label}
                    </div>
                    <div className="mt-1.5 text-[28px] font-semibold tracking-[-0.02em] text-ink-strong tabular-nums">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted px-4 py-3 text-[13px] text-ink-muted">
                <div className="flex items-center gap-2">
                  <CheckCircleIcon className="h-[18px] w-[18px] shrink-0" />
                  <span>
                    Write-before-call invariant active · Single gate in{" "}
                    <code className="font-mono text-[12px] text-ink-strong">
                      app/guard.py
                    </code>
                  </span>
                </div>
                <Link
                  href="/ledger"
                  className="font-medium text-ink-strong hover:underline underline-offset-4"
                >
                  Inspect ledger &rarr;
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Column Problem Row */}
        <section className="container-content section-space border-t border-border-subtle">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
            {PROBLEMS.map((p) => (
              <div key={p.title}>
                <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink-strong">
                  {p.title}
                </h2>
                <p className="text-body mt-2">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="container-content section-space border-t border-border-subtle">
          <h2 className="text-heading max-w-[760px]">
            Write first. Call once. Settle automatically.
          </h2>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PIPELINE.map((item) => (
              <div
                key={item.name}
                className="flex flex-col justify-between rounded-xl border border-border-base bg-surface-muted p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-ink-subtle">
                    {item.step}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${item.badge}`}
                  >
                    Active
                  </span>
                </div>
                <div className="mt-5">
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-ink-strong">
                    {item.name}
                  </h3>
                  <p className="text-body mt-1.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Endcap */}
        <section className="container-content flex flex-col items-center justify-center border-t border-border-subtle py-20 text-center">
          <h2 className="text-heading max-w-[600px]">
            Every booking, exactly once.
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href="/proof" className="btn-primary">
              Run the Fault Lab
            </Link>
            <Link href="/ledger" className="btn-secondary">
              View Ledger
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
