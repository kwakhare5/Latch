"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertBanner } from "@/components/AlertBanner";
import { StatCard } from "@/components/StatCard";
import { apiFetch, type ProofMetrics, type SessionStats } from "@/lib/api";
import { formatPercent, toAlertLevel, type AdapterMode } from "@/lib/format";

interface ProofPayload {
  selected_adapter: AdapterMode;
  metrics: ProofMetrics;
  session_stats: SessionStats;
  calls_per_confirmed: number | null;
}

export default function ProofPage() {
  const [adapter, setAdapter] = useState<AdapterMode>("stub");
  const [data, setData] = useState<ProofPayload | null>(null);
  const [demoFlash, setDemoFlash] = useState<{
    title: string;
    result: string;
    level: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function loadProof(target: AdapterMode) {
    setError(null);
    try {
      const payload = await apiFetch<ProofPayload>(`/api/proof?adapter=${target}`);
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Backend offline.");
    }
  }

  useEffect(() => {
    void loadProof(adapter);
  }, [adapter]);

  async function runDemo(kind: "double-tap" | "timeout" | "crash") {
    setBusy(kind);
    setError(null);
    try {
      const res = await apiFetch<{
        title: string;
        result: string;
        level: string;
      }>(`/api/proof/demo/${kind}`, { method: "POST" });
      setDemoFlash(res);
      setAdapter("stub");
      await loadProof("stub");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo run failed.");
    } finally {
      setBusy(null);
    }
  }

  const metrics = data?.metrics;

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.04em] text-ink">
            Proof
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live Postgres metrics. Fault demos run in Stub Mode only.
          </p>
        </div>
        <div className="inline-flex rounded-full bg-surface p-1">
          <button
            type="button"
            onClick={() => setAdapter("stub")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              adapter === "stub" ? "bg-ink text-bg" : "text-ink-muted"
            }`}
          >
            Stub Demo
          </button>
          <button
            type="button"
            onClick={() => setAdapter("dineout")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              adapter === "dineout" ? "bg-ink text-bg" : "text-ink-muted"
            }`}
          >
            Real Dineout
          </button>
        </div>
      </div>

      {demoFlash && (
        <AlertBanner level={toAlertLevel(demoFlash.level)} role="status">
          <strong>{demoFlash.title}:</strong> {demoFlash.result} ·{" "}
          <Link href="/ledger" className="underline">
            Ledger
          </Link>
        </AlertBanner>
      )}

      {error && <AlertBanner level="failed">{error}</AlertBanner>}

      <section className="grid gap-4 tabular-nums sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          variant="muted"
          label="Calls / confirmed"
          value={
            data?.calls_per_confirmed != null
              ? data.calls_per_confirmed.toFixed(2)
              : "—"
          }
          subtext={`${data?.session_stats.booking_calls ?? 0} calls / ${data?.session_stats.confirmed_this_session ?? 0} confirmed`}
        />
        <StatCard
          variant="muted"
          label="Duplicates blocked"
          value={data?.session_stats.duplicates_blocked ?? 0}
          valueClassName="text-info"
        />
        <StatCard
          variant="muted"
          label="Confirmed"
          value={metrics?.confirmed ?? "—"}
          valueClassName="text-ok"
        />
        <StatCard
          variant="muted"
          label="Unknown rate"
          value={formatPercent(metrics?.unknown_rate, Boolean(metrics))}
          subtext={`${metrics?.unknown ?? 0} unknown / ${metrics?.total_actions ?? 0} total`}
        />
        <StatCard
          variant="muted"
          label="Median settle"
          value={
            metrics?.median_settle_seconds != null
              ? `${metrics.median_settle_seconds}s`
              : "—"
          }
        />
        <StatCard
          variant="muted"
          label="Needs human"
          value={metrics?.needs_human ?? "—"}
          valueClassName="text-warn"
          subtext={`${metrics?.failed ?? 0} failed · ${metrics?.pending ?? 0} pending`}
        />
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">
          Fault Lab
        </h2>
        <p className="mt-1 mb-6 text-sm text-ink-muted">
          Fresh slot every click. Run as often as you want.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="flex flex-col justify-between gap-6 rounded-2xl border border-inverse-border bg-ink p-6 text-bg">
            <div>
              <span className="font-mono text-xs font-bold text-ink-inverse">01</span>
              <h3 className="mt-2 text-lg font-bold">Double-Tap</h3>
              <p className="mt-2 text-sm text-ink-inverse">
                Two taps, one intent. 1 call, 1 blocked.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("double-tap")}
              className="w-full rounded-full bg-bg px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-hover disabled:opacity-50"
            >
              {busy === "double-tap" ? "Firing..." : "Fire Double-Tap"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6">
            <div>
              <span className="font-mono text-xs font-bold text-ink-subtle">02</span>
              <h3 className="mt-2 text-lg font-bold text-ink">Timeout</h3>
              <p className="mt-2 text-sm text-ink-muted">
                Drops the reply. Saves <span className="font-mono text-xs text-warn">unknown</span>, 0 retries.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("timeout")}
              className="w-full rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-85 disabled:opacity-50"
            >
              {busy === "timeout" ? "Firing..." : "Fire Timeout"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6">
            <div>
              <span className="font-mono text-xs font-bold text-ink-subtle">03</span>
              <h3 className="mt-2 text-lg font-bold text-ink">Crash</h3>
              <p className="mt-2 text-sm text-ink-muted">
                Leftover <span className="font-mono text-xs text-info">pending</span> becomes <span className="font-mono text-xs text-warn">needs_human</span>, 0 calls.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("crash")}
              className="w-full rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-85 disabled:opacity-50"
            >
              {busy === "crash" ? "Firing..." : "Fire Crash Recovery"}
            </button>
          </article>
        </div>
      </section>

      <section className="mt-16 rounded-2xl border border-border bg-bg p-6">
        <h2 className="mb-3 text-lg font-bold text-ink">Failures by Tool</h2>
        {metrics && Object.keys(metrics.failures_by_tool).length > 0 ? (
          <table className="w-full border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-border text-xs font-bold uppercase tracking-wider text-ink-subtle">
                <th className="py-2">Tool</th>
                <th className="py-2">Failed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {Object.entries(metrics.failures_by_tool).map(([tool, count]) => (
                <tr key={tool}>
                  <td className="py-2 font-mono text-xs">{tool}</td>
                  <td className="py-2 text-danger">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-ink-subtle">
            No failed Actions for <span className="font-mono text-xs">{adapter}</span>.
          </p>
        )}
      </section>
    </div>
  );
}
