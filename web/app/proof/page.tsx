"use client";

import { useCallback, useEffect, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import {
  api,
  type FaultDemoResponse,
  type ProofResponse,
} from "@/lib/api";
import { formatPercent, formatSeconds } from "@/lib/format";

export default function ProofPage() {
  const [adapter, setAdapter] = useState<"stub" | "dineout">("stub");
  const [proof, setProof] = useState<ProofResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<FaultDemoResponse | null>(null);

  const loadProof = useCallback(async (mode: "stub" | "dineout") => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.proof(mode);
      setProof(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProof(adapter);
  }, [adapter, loadProof]);

  async function runDemo(
    key: "double-tap" | "timeout" | "crash",
    fn: () => Promise<FaultDemoResponse>
  ) {
    setRunning(key);
    setError(null);
    setLastResult(null);
    try {
      const res = await fn();
      setLastResult(res);
      await loadProof("stub");
      setAdapter("stub");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fault demo failed.");
    } finally {
      setRunning(null);
    }
  }

  const m = proof?.metrics;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main className="container-content section-space">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[640px]">
            <h1 className="text-heading">Proof, not promises.</h1>
            <p className="text-deck mt-3">
              Break the booking flow on purpose. Watch Postgres hold.
            </p>
          </div>

          {/* Adapter Toggle */}
          <div className="inline-flex rounded-full border border-border-base bg-surface-muted p-1">
            {(["stub", "dineout"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAdapter(mode)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors ${
                  adapter === mode
                    ? "bg-black text-white"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                {mode === "stub" ? "Stub Demo" : "Real Dineout"}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] text-[#b91c1c]">
            {error}
          </div>
        )}

        {/* Metrics Grid */}
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: "Total actions", value: m ? String(m.total_actions) : "—" },
            { label: "Confirmed", value: m ? String(m.confirmed) : "—" },
            { label: "Unknown rate", value: m ? formatPercent(m.unknown_rate) : "—" },
            {
              label: "Median settle",
              value: m ? formatSeconds(m.median_settle_seconds) : "—",
            },
            {
              label: "Duplicates blocked",
              value: proof
                ? String(proof.session_stats.duplicates_blocked)
                : "—",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-border-base bg-surface-muted p-5"
            >
              <div className="text-[12px] font-medium text-ink-muted">
                {stat.label}
              </div>
              <div className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-ink-strong tabular-nums">
                {loading && !proof ? "—" : stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Last Fault Lab Output */}
        {lastResult && (
          <div className="mt-6 rounded-2xl border border-border-base bg-white p-5">
            <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-subtle">
              {lastResult.title}
            </div>
            <p className="mt-1 text-[15px] font-medium text-ink-strong">
              {lastResult.result}
            </p>
          </div>
        )}

        {/* Fault Lab (3 cards) */}
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-border-base bg-white p-6">
            <div>
              <h2 className="text-[18px] font-semibold text-ink-strong">
                Double-click race
              </h2>
              <p className="text-body mt-2">
                Fire two bookings at once.
              </p>
            </div>
            <button
              type="button"
              disabled={running !== null}
              onClick={() => runDemo("double-tap", api.demoDoubleTap)}
              className="btn-primary mt-8 w-full disabled:opacity-40"
            >
              {running === "double-tap" ? "Running..." : "Run test"}
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border-base bg-white p-6">
            <div>
              <h2 className="text-[18px] font-semibold text-ink-strong">
                Timeout mid-flight
              </h2>
              <p className="text-body mt-2">
                Simulate an unknown response.
              </p>
            </div>
            <button
              type="button"
              disabled={running !== null}
              onClick={() => runDemo("timeout", api.demoTimeout)}
              className="btn-primary mt-8 w-full disabled:opacity-40"
            >
              {running === "timeout" ? "Running..." : "Run test"}
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border-base bg-white p-6">
            <div>
              <h2 className="text-[18px] font-semibold text-ink-strong">
                Crash recovery
              </h2>
              <p className="text-body mt-2">
                Leftover <code className="font-mono text-[13px]">pending</code>{" "}
                becomes <code className="font-mono text-[13px]">unknown</code>.
              </p>
            </div>
            <button
              type="button"
              disabled={running !== null}
              onClick={() => runDemo("crash", api.demoCrash)}
              className="btn-primary mt-8 w-full disabled:opacity-40"
            >
              {running === "crash" ? "Running..." : "Run test"}
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
