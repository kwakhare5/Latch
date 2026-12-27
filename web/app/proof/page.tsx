"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, type ProofMetrics, type SessionStats } from "@/lib/api";

interface ProofPayload {
  selected_adapter: "stub" | "dineout";
  metrics: ProofMetrics;
  session_stats: SessionStats;
  calls_per_confirmed: number | null;
}

export default function ProofPage() {
  const [adapter, setAdapter] = useState<"stub" | "dineout">("stub");
  const [data, setData] = useState<ProofPayload | null>(null);
  const [demoFlash, setDemoFlash] = useState<{
    title: string;
    result: string;
    level: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function loadProof(target: "stub" | "dineout") {
    setError(null);
    try {
      const payload = await apiFetch<ProofPayload>(`/api/proof?adapter=${target}`);
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach local FastAPI backend on port 8000."
      );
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
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950">
            Proof &amp; Demo
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Live SQL metrics from <span className="font-mono text-xs">actions</span>.
            Fault demos always run on Stub Mode.
          </p>
        </div>
        <div className="inline-flex overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
          <button
            type="button"
            onClick={() => setAdapter("stub")}
            className={`px-4 py-2 text-xs font-bold transition ${
              adapter === "stub"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            Stub Demo
          </button>
          <button
            type="button"
            onClick={() => setAdapter("dineout")}
            className={`px-4 py-2 text-xs font-bold transition ${
              adapter === "dineout"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            Real Dineout
          </button>
        </div>
      </div>

      {demoFlash && (
        <div
          role="status"
          className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
            demoFlash.level === "confirmed"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-amber-300 bg-amber-50 text-amber-800"
          }`}
        >
          <strong>{demoFlash.title}:</strong> {demoFlash.result}{" "}
          &middot;{" "}
          <Link href="/ledger" className="underline">
            View in Ledger
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <section className="grid gap-4 tabular-nums sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-zinc-500">
            Calls / confirmed (this session)
          </div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-zinc-950">
            {data?.calls_per_confirmed != null
              ? data.calls_per_confirmed.toFixed(2)
              : "—"}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {data?.session_stats.booking_calls ?? 0} calls /{" "}
            {data?.session_stats.confirmed_this_session ?? 0} confirmed
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-zinc-500">
            Duplicates blocked (this session)
          </div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-zinc-950">
            {data?.session_stats.duplicates_blocked ?? 0}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-zinc-500">Confirmed (SQL)</div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-emerald-700">
            {metrics?.confirmed ?? "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-zinc-500">Unknown rate (SQL)</div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-amber-700">
            {metrics && metrics.unknown_rate !== null
              ? `${(metrics.unknown_rate * 100).toFixed(1)}%`
              : metrics
                ? "0.0%"
                : "—"}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {metrics?.unknown ?? 0} unknown / {metrics?.total_actions ?? 0} total
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-zinc-500">
            Median settle time (SQL)
          </div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-zinc-950">
            {metrics?.median_settle_seconds != null
              ? `${metrics.median_settle_seconds}s`
              : "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-zinc-500">Needs human (SQL)</div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-amber-700">
            {metrics?.needs_human ?? "—"}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {metrics?.failed ?? 0} failed &middot; {metrics?.pending ?? 0} pending
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-1 text-xl font-extrabold text-zinc-950">
          Fault Lab (Stub Only)
        </h2>
        <p className="mb-5 text-sm text-zinc-600">
          Each click uses a fresh slot. Run any test as many times as you like.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <div>
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 font-mono text-xs font-extrabold text-blue-700">
                01
              </div>
              <h3 className="mb-1.5 text-base font-bold text-zinc-950">Double-Tap</h3>
              <p className="text-sm text-zinc-600">
                Fires 2 concurrent calls for the same intent. Expect <strong>1</strong>{" "}
                booking call and 1 duplicate blocked.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("double-tap")}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
            >
              {busy === "double-tap" ? "Firing..." : "Fire Double-Tap"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <div>
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 font-mono text-xs font-extrabold text-amber-700">
                02
              </div>
              <h3 className="mb-1.5 text-base font-bold text-zinc-950">
                Timeout (with orderId)
              </h3>
              <p className="text-sm text-zinc-600">
                Drops the response after creation. Saves{" "}
                <span className="font-mono text-xs">unknown</span> with 0 retries so
                Settler resolves it.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("timeout")}
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-bold text-zinc-900 shadow-xs transition hover:bg-zinc-50 disabled:opacity-50"
            >
              {busy === "timeout" ? "Firing..." : "Fire Timeout"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <div>
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 font-mono text-xs font-extrabold text-red-700">
                03
              </div>
              <h3 className="mb-1.5 text-base font-bold text-zinc-950">
                Crash Recovery
              </h3>
              <p className="text-sm text-zinc-600">
                Commits <span className="font-mono text-xs">pending</span> then runs boot
                recovery. Marks <span className="font-mono text-xs">unknown</span> +{" "}
                <span className="font-mono text-xs">needs_human</span> with 0 calls.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("crash")}
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-bold text-zinc-900 shadow-xs transition hover:bg-zinc-50 disabled:opacity-50"
            >
              {busy === "crash" ? "Firing..." : "Fire Crash Recovery"}
            </button>
          </article>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
        <h2 className="mb-3 text-lg font-extrabold text-zinc-950">
          Failures by Tool
        </h2>
        {metrics && Object.keys(metrics.failures_by_tool).length > 0 ? (
          <table className="w-full border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-zinc-200 text-xs font-bold uppercase text-zinc-500">
                <th className="py-2">Tool</th>
                <th className="py-2">Failed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {Object.entries(metrics.failures_by_tool).map(([tool, count]) => (
                <tr key={tool}>
                  <td className="py-2 font-mono text-xs">{tool}</td>
                  <td className="py-2">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-zinc-500">
            No failed Actions for <span className="font-mono text-xs">{adapter}</span>.
          </p>
        )}
      </section>
    </div>
  );
}
