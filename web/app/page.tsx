"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdapterMode } from "@/components/AdapterModeProvider";
import { AlertBanner } from "@/components/AlertBanner";
import { apiFetch, type ProofMetrics } from "@/lib/api";
import {
  formatPercent,
  getAdapterModeDisplay,
  toAlertLevel,
} from "@/lib/format";

type DemoKind = "double-tap" | "timeout" | "crash";

interface DemoResult {
  title: string;
  result: string;
  level: string;
}

const FAILURE_ROWS = [
  {
    failure: "User or agent retries a tap",
    without: "Two reservations created on the provider side.",
    withLatch: "Active-intent lock blocks the second call before it leaves.",
  },
  {
    failure: "Network drops after the request leaves",
    without: "Caller sees a timeout and blindly tries again.",
    withLatch: "Row is saved as unknown and settled by status check only.",
  },
  {
    failure: "Process crashes mid-booking",
    without: "No receipt survives and nobody knows what happened.",
    withLatch: "Boot recovery marks leftover pending rows as needs_human.",
  },
];

const PIPELINE_STEPS = [
  {
    title: "Write pending first",
    state: "pending",
    stateClass: "bg-info-soft text-info",
    detail: "Latch commits a unique Action row to Postgres before any external call.",
  },
  {
    title: "Call provider once",
    state: "single gate",
    stateClass: "bg-surface text-ink-muted",
    detail: "Only the Guard can invoke booking writes, through the active Adapter.",
  },
  {
    title: "Save the real outcome",
    state: "confirmed / failed",
    stateClass: "bg-ok-soft text-ok",
    detail: "Every result stays permanently in the Ledger. Fresh retries require proven failed.",
  },
  {
    title: "Settle unknowns safely",
    state: "unknown",
    stateClass: "bg-warn-soft text-warn",
    detail: "The Settler polls read-only status with backoff and stops after 7 checks.",
  },
];

export default function LandingPage() {
  const { adapterMode, offline: modeOffline } = useAdapterMode();
  const [metrics, setMetrics] = useState<ProofMetrics | null>(null);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState<DemoKind | null>(null);
  const [demoResult, setDemoResult] = useState<DemoResult | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  async function loadOverview() {
    try {
      const data = await apiFetch<{ adapter_mode: string; metrics: ProofMetrics }>(
        "/api/overview"
      );
      setMetrics(data.metrics);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  async function runDemo(kind: DemoKind) {
    setBusy(kind);
    setDemoError(null);
    try {
      const res = await apiFetch<DemoResult>(`/api/proof/demo/${kind}`, {
        method: "POST",
      });
      setDemoResult(res);
      await loadOverview();
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : "Demo run failed.");
    } finally {
      setBusy(null);
    }
  }

  const mode = getAdapterModeDisplay(adapterMode, modeOffline || offline);
  const unknownPct = formatPercent(metrics?.unknown_rate, Boolean(metrics));

  return (
    <div className="bg-bg">
      {/* Section 1: Split Hero + Live Postgres Snapshot */}
      <section className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:py-20">
        <div className="animate-fade-up lg:col-span-6">
          <h1 className="text-4xl font-extrabold leading-[1.06] tracking-[-0.035em] text-ink sm:text-5xl">
            Stop double-booking restaurant tables through MCP.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-muted">
            Latch puts a Postgres write-ahead Guard, permanent Ledger, and read-only
            Settler in front of Swiggy Dineout booking calls so every retry stays safe.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/book"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-accent px-5 text-sm font-semibold text-panel shadow-xs transition hover:bg-accent-hover"
            >
              Book a test table
            </Link>
            <a
              href="#fault-lab"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-panel px-5 text-sm font-semibold text-ink shadow-xs transition hover:bg-surface"
            >
              Run Fault Lab
            </a>
          </div>
          <p className="mt-4 text-xs text-ink-subtle">
            Runs locally in Stub Mode by default. Zero real bookings or charges.
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-border bg-panel shadow-md">
            <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
              <span className="text-xs font-semibold text-ink">
                Live Ledger Snapshot
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-panel px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                <span className={`h-1.5 w-1.5 rounded-full ${mode.dotClass}`} />
                {mode.label}
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-border tabular-nums">
              <div className="p-5">
                <div className="text-xs font-semibold text-ink-subtle">Confirmed</div>
                <div className="mt-1 text-3xl font-extrabold tracking-[-0.03em] text-ok">
                  {metrics ? metrics.confirmed : "—"}
                </div>
              </div>
              <div className="p-5">
                <div className="text-xs font-semibold text-ink-subtle">Unknown rate</div>
                <div className="mt-1 text-3xl font-extrabold tracking-[-0.03em] text-ink">
                  {unknownPct}
                </div>
              </div>
              <div className="p-5">
                <div className="text-xs font-semibold text-ink-subtle">Needs human</div>
                <div className="mt-1 text-3xl font-extrabold tracking-[-0.03em] text-warn">
                  {metrics ? metrics.needs_human : "—"}
                </div>
              </div>
              <div className="p-5">
                <div className="text-xs font-semibold text-ink-subtle">Total Actions</div>
                <div className="mt-1 text-3xl font-extrabold tracking-[-0.03em] text-ink">
                  {metrics ? metrics.total_actions : "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border bg-bg px-5 py-3 text-xs text-ink-subtle">
              <span>
                {offline
                  ? "Start FastAPI on port 8000 to load live metrics."
                  : "Queried directly from your local Postgres actions table."}
              </span>
              <Link href="/ledger" className="font-semibold text-accent hover:underline">
                Open Ledger
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Three Real Booking Failures */}
      <section className="border-y border-border bg-panel py-16">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
              What breaks when agents call booking tools directly
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Standard HTTP retries assume calls are safe to repeat. Restaurant bookings are not.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-semibold text-ink-subtle">
                  <th className="px-5 py-3">Failure</th>
                  <th className="px-5 py-3">Without Latch</th>
                  <th className="px-5 py-3">With Latch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-panel">
                {FAILURE_ROWS.map((row) => (
                  <tr key={row.failure} className="align-top">
                    <td className="px-5 py-4 font-semibold text-ink">{row.failure}</td>
                    <td className="px-5 py-4 text-ink-muted">{row.without}</td>
                    <td className="px-5 py-4 font-medium text-ink">{row.withLatch}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 3: Interactive Fault Lab */}
      <section id="fault-lab" className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
              Test the failure modes right here
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Every button runs against the local Stub Adapter with a fresh slot and updates
              the Postgres snapshot above.
            </p>
          </div>
          <Link
            href="/proof"
            className="text-sm font-semibold text-accent hover:underline"
          >
            Full proof metrics →
          </Link>
        </div>

        <div className="mt-6">
          {demoResult && (
            <AlertBanner level={toAlertLevel(demoResult.level)} role="status">
              <strong>{demoResult.title}:</strong> {demoResult.result}{" "}
              <Link href="/ledger" className="underline">
                Inspect in Ledger
              </Link>
            </AlertBanner>
          )}
          {demoError && <AlertBanner level="failed">{demoError}</AlertBanner>}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-panel p-6 shadow-xs">
            <div>
              <h3 className="text-lg font-bold text-ink">Double-tap booking</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Sends two concurrent calls for the same Intent. One booking call goes out,
                one duplicate is blocked.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("double-tap")}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-panel transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy === "double-tap" ? "Running..." : "Run double-tap"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-panel p-6 shadow-xs">
            <div>
              <h3 className="text-lg font-bold text-ink">Timeout after send</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Drops the reply after creating an order ID. Saved as unknown with zero
                automatic retries.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("timeout")}
              className="w-full rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-panel transition hover:opacity-85 disabled:opacity-50"
            >
              {busy === "timeout" ? "Running..." : "Run timeout"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-panel p-6 shadow-xs">
            <div>
              <h3 className="text-lg font-bold text-ink">Crash recovery</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Leaves a pending row in Postgres and runs startup recovery. Flagged as
                needs_human with zero calls.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("crash")}
              className="w-full rounded-lg border border-border bg-panel px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface disabled:opacity-50"
            >
              {busy === "crash" ? "Running..." : "Run crash recovery"}
            </button>
          </article>
        </div>
      </section>

      {/* Section 4: How Latch Handles a Booking */}
      <section className="border-t border-border bg-panel py-16">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
              How every booking moves through Latch
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Manual clicks and future chat requests both pass through the same Guard boundary.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STEPS.map((step) => (
              <div
                key={step.title}
                className="rounded-2xl border border-border bg-bg p-6"
              >
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${step.stateClass}`}
                >
                  {step.state}
                </span>
                <h3 className="mt-3 text-base font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5: Direct Closing CTA */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-ink px-8 py-12 text-panel">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              Try a test booking locally
            </h2>
            <p className="mt-2 text-sm text-ink-inverse">
              Pick a demo venue, book a free slot, and verify the permanent record in the
              Ledger without making a real reservation.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/book"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-accent px-5 text-sm font-semibold text-panel transition hover:bg-accent-hover"
            >
              Book a test table
            </Link>
            <Link
              href="/ledger"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-inverse-border px-5 text-sm font-semibold text-panel transition hover:bg-inverse-border"
            >
              Inspect the Ledger
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
