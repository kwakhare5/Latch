"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { api, type FaultDemoResponse, type ProofResponse } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";

type DemoId = "double-tap" | "timeout" | "crash";

const DEMOS: {
  id: DemoId;
  title: string;
  body: string;
  button: string;
  steps: string[];
}[] = [
  {
    id: "double-tap",
    title: "Double-tap",
    body: "Sends two booking calls at the same time for the same table. Only one reaches the booking tool.",
    button: "Fire double-tap",
    steps: [
      "1. Saved pending",
      "2. Called tool (1×)",
      "3. Second tap blocked",
    ],
  },
  {
    id: "timeout",
    title: "Timeout",
    body: "Drops the response mid-booking. Marks the row as checking instead of retrying blindly.",
    button: "Fire timeout",
    steps: [
      "1. Saved pending",
      "2. Response dropped",
      "3. Marked checking (no retry)",
    ],
  },
  {
    id: "crash",
    title: "Crash recovery",
    body: "Writes the attempt before calling out, then simulates a restart. Reads back as checking, never re-books.",
    button: "Fire crash",
    steps: [
      "1. Saved pending",
      "2. Process restarted",
      "3. Recovered as checking",
    ],
  },
];

export default function DemoPage() {
  const [proof, setProof] = useState<ProofResponse | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  const [running, setRunning] = useState<DemoId | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [lastDemoId, setLastDemoId] = useState<DemoId | null>(null);
  const [demoResult, setDemoResult] = useState<FaultDemoResponse | null>(null);

  const loadProof = useCallback(async () => {
    setProofError(null);
    try {
      const data = await api.proof("stub");
      setProof(data);
    } catch (err) {
      setProof(null);
      setProofError(
        err instanceof Error
          ? err.message
          : "Could not load metrics from the backend."
      );
    }
  }, []);

  useEffect(() => {
    loadProof();
  }, [loadProof]);

  async function runDemo(id: DemoId) {
    setRunning(id);
    setDemoError(null);
    try {
      let res: FaultDemoResponse;
      if (id === "double-tap") {
        res = await api.demoDoubleTap();
      } else if (id === "timeout") {
        res = await api.demoTimeout();
      } else {
        res = await api.demoCrash();
      }
      setLastDemoId(id);
      setDemoResult(res);
      await loadProof();
    } catch (err) {
      setDemoResult(null);
      setLastDemoId(null);
      setDemoError(
        err instanceof Error
          ? err.message
          : "Demo request failed. Make sure the backend is running."
      );
    } finally {
      setRunning(null);
    }
  }

  const activeSteps =
    DEMOS.find((d) => d.id === lastDemoId)?.steps ?? null;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main className="container-content section-space">
        <div className="max-w-[680px]">
          <h1 className="text-heading">Live demo.</h1>
          <p className="text-deck mt-3">
            Break a booking on purpose. Runs against the local stub and Postgres
            — no real money, no Swiggy login.
          </p>
        </div>

        {/* 3 Fault Demo Cards */}
        <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {DEMOS.map((demo) => {
            const busy = running === demo.id;
            return (
              <div
                key={demo.id}
                className="flex flex-col justify-between rounded-2xl border border-border-base bg-surface-card p-6"
              >
                <div>
                  <h2 className="text-[18px] font-semibold text-ink-strong">
                    {demo.title}
                  </h2>
                  <p className="text-body mt-2 text-[14px]">{demo.body}</p>
                </div>
                <button
                  type="button"
                  disabled={running !== null}
                  onClick={() => runDemo(demo.id)}
                  className="btn-primary mt-6 w-full disabled:opacity-50"
                >
                  {busy ? "Running..." : demo.button}
                </button>
              </div>
            );
          })}
        </section>

        {/* Demo Error */}
        {demoError && (
          <div className="mt-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] text-status-error">
            {demoError}
          </div>
        )}

        {/* Latest Run Result */}
        {demoResult && (
          <section className="mt-8 rounded-2xl border border-border-base bg-surface-card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[12px] font-medium text-ink-subtle">
                  Latest run
                </div>
                <h2 className="mt-1 text-[20px] font-semibold text-ink-strong">
                  {demoResult.title}
                </h2>
                <p className="mt-2 text-[15px] text-ink-muted">
                  {demoResult.result}
                </p>
              </div>
              <StatusBadge
                status={demoResult.action?.status ?? demoResult.level}
                needsHuman={demoResult.action?.needs_human}
                paymentState={demoResult.action?.payment_state}
              />
            </div>

            {activeSteps && (
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink-strong">
                {activeSteps.map((step, i) => (
                  <div key={step} className="flex items-center gap-2">
                    <span className="rounded-full border border-border-base bg-[#faf9f7] px-3 py-1">
                      {step}
                    </span>
                    {i < activeSteps.length - 1 && (
                      <span className="text-ink-subtle">→</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border-subtle bg-[#faf9f7] p-4">
                <div className="text-[12px] text-ink-subtle">
                  Booking calls
                </div>
                <div className="mt-1 text-[22px] font-semibold tabular-nums text-ink-strong">
                  {demoResult.calls_made ?? "—"}
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-[#faf9f7] p-4">
                <div className="text-[12px] text-ink-subtle">
                  Duplicates blocked
                </div>
                <div className="mt-1 text-[22px] font-semibold tabular-nums text-ink-strong">
                  {demoResult.deduped_count ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-[#faf9f7] p-4">
                <div className="text-[12px] text-ink-subtle">Order ID</div>
                <div className="mt-1 truncate font-mono text-[13px] font-medium text-ink-strong">
                  {demoResult.action?.vendor_order_id ?? "None yet"}
                </div>
              </div>
            </div>

            {demoResult.action && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4 text-[12px] text-ink-muted">
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono">
                  <span>key: {demoResult.action.idempotency_key}</span>
                  <span>
                    {formatTimestamp(demoResult.action.created_at)}
                  </span>
                </div>
                <Link
                  href="/ledger"
                  className="font-medium text-ink-strong underline-offset-4 hover:underline"
                >
                  View in Bookings →
                </Link>
              </div>
            )}
          </section>
        )}

        {/* Compact 3-Number Strip */}
        <section className="mt-12 border-t border-border-subtle pt-8">
          {proofError && (
            <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] text-status-error">
              {proofError}
            </div>
          )}

          {proof && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border-base bg-surface-card p-5">
                <div className="text-[12px] text-ink-subtle">
                  Calls per booking
                </div>
                <div className="mt-1 text-[28px] font-semibold tabular-nums text-ink-strong">
                  {proof.calls_per_confirmed !== null
                    ? proof.calls_per_confirmed.toFixed(2)
                    : "—"}
                </div>
                <div className="mt-1 text-[12px] text-ink-muted">
                  Target: 1.00
                </div>
              </div>
              <div className="rounded-2xl border border-border-base bg-surface-card p-5">
                <div className="text-[12px] text-ink-subtle">
                  Duplicates blocked
                </div>
                <div className="mt-1 text-[28px] font-semibold tabular-nums text-ink-strong">
                  {proof.session_stats.duplicates_blocked}
                </div>
                <div className="mt-1 text-[12px] text-ink-muted">
                  This session
                </div>
              </div>
              <div className="rounded-2xl border border-border-base bg-surface-card p-5">
                <div className="text-[12px] text-ink-subtle">
                  Total attempts
                </div>
                <div className="mt-1 text-[28px] font-semibold tabular-nums text-ink-strong">
                  {proof.metrics.total_actions}
                </div>
                <div className="mt-1 text-[12px] text-ink-muted">
                  Saved in Postgres
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
