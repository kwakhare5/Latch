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
    <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[36px] font-extrabold tracking-[-0.04em] text-[#0d0d0d] sm:text-[44px]">
            Proof &amp; Demo
          </h1>
          <p className="mt-1 text-[15px] text-[#666666]">
            Live SQL metrics from <span className="font-mono text-[13px] text-[#0d0d0d]">actions</span>.
            Fault demos always run on Stub Mode.
          </p>
        </div>
        <div className="inline-flex rounded-full bg-[#f5f5f5] p-1">
          <button
            type="button"
            onClick={() => setAdapter("stub")}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
              adapter === "stub" ? "bg-[#0d0d0d] text-white" : "text-[#666666]"
            }`}
          >
            Stub Demo
          </button>
          <button
            type="button"
            onClick={() => setAdapter("dineout")}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
              adapter === "dineout" ? "bg-[#0d0d0d] text-white" : "text-[#666666]"
            }`}
          >
            Real Dineout
          </button>
        </div>
      </div>

      {demoFlash && (
        <div
          role="status"
          className={`mb-6 rounded-2xl border px-5 py-3.5 text-[14px] ${
            demoFlash.level === "confirmed"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <strong>{demoFlash.title}:</strong> {demoFlash.result} &middot;{" "}
          <Link href="/ledger" className="underline">
            View in Ledger
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-[14px] text-red-900"
        >
          {error}
        </div>
      )}

      <section className="grid gap-4 tabular-nums sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6">
          <div className="text-[13px] font-semibold text-[#737373]">
            Calls / confirmed (this session)
          </div>
          <div className="mt-2 text-[38px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
            {data?.calls_per_confirmed != null
              ? data.calls_per_confirmed.toFixed(2)
              : "—"}
          </div>
          <div className="mt-1 text-[12px] text-[#737373]">
            {data?.session_stats.booking_calls ?? 0} calls /{" "}
            {data?.session_stats.confirmed_this_session ?? 0} confirmed
          </div>
        </div>

        <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6">
          <div className="text-[13px] font-semibold text-[#737373]">
            Duplicates blocked (this session)
          </div>
          <div className="mt-2 text-[38px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
            {data?.session_stats.duplicates_blocked ?? 0}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6">
          <div className="text-[13px] font-semibold text-[#737373]">Confirmed (SQL)</div>
          <div className="mt-2 text-[38px] font-extrabold tracking-[-0.04em] text-emerald-700">
            {metrics?.confirmed ?? "—"}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6">
          <div className="text-[13px] font-semibold text-[#737373]">Unknown rate (SQL)</div>
          <div className="mt-2 text-[38px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
            {metrics && metrics.unknown_rate !== null
              ? `${(metrics.unknown_rate * 100).toFixed(1)}%`
              : metrics
                ? "0.0%"
                : "—"}
          </div>
          <div className="mt-1 text-[12px] text-[#737373]">
            {metrics?.unknown ?? 0} unknown / {metrics?.total_actions ?? 0} total
          </div>
        </div>

        <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6">
          <div className="text-[13px] font-semibold text-[#737373]">
            Median settle time (SQL)
          </div>
          <div className="mt-2 text-[38px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
            {metrics?.median_settle_seconds != null
              ? `${metrics.median_settle_seconds}s`
              : "—"}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6">
          <div className="text-[13px] font-semibold text-[#737373]">Needs human (SQL)</div>
          <div className="mt-2 text-[38px] font-extrabold tracking-[-0.04em] text-[#0d0d0d]">
            {metrics?.needs_human ?? "—"}
          </div>
          <div className="mt-1 text-[12px] text-[#737373]">
            {metrics?.failed ?? 0} failed &middot; {metrics?.pending ?? 0} pending
          </div>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-[24px] font-extrabold tracking-[-0.03em] text-[#0d0d0d]">
          Fault Lab
        </h2>
        <p className="mt-1 mb-6 text-[14px] text-[#666666]">
          Each click uses a fresh slot. Run any test as many times as you like.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-[#1f1f1f] bg-[#0d0d0d] p-7 text-white">
            <div>
              <span className="font-mono text-[12px] font-bold text-[#a3a3a3]">01</span>
              <h3 className="mt-2 text-[19px] font-bold">Double-Tap</h3>
              <p className="mt-2 text-[14px] text-[#a3a3a3]">
                Fires 2 concurrent calls for the same intent. Expect 1 booking call and 1
                duplicate blocked.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("double-tap")}
              className="w-full rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-[#0d0d0d] transition hover:bg-[#e5e5e5] disabled:opacity-50"
            >
              {busy === "double-tap" ? "Firing..." : "Fire Double-Tap"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-7">
            <div>
              <span className="font-mono text-[12px] font-bold text-[#737373]">02</span>
              <h3 className="mt-2 text-[19px] font-bold text-[#0d0d0d]">
                Timeout (with orderId)
              </h3>
              <p className="mt-2 text-[14px] text-[#666666]">
                Drops the response after creation. Saves <span className="font-mono text-[12px]">unknown</span> with 0 retries.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("timeout")}
              className="w-full rounded-full bg-[#0d0d0d] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#262626] disabled:opacity-50"
            >
              {busy === "timeout" ? "Firing..." : "Fire Timeout"}
            </button>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-7">
            <div>
              <span className="font-mono text-[12px] font-bold text-[#737373]">03</span>
              <h3 className="mt-2 text-[19px] font-bold text-[#0d0d0d]">Crash Recovery</h3>
              <p className="mt-2 text-[14px] text-[#666666]">
                Commits <span className="font-mono text-[12px]">pending</span> then runs boot recovery. Marks <span className="font-mono text-[12px]">needs_human</span> with 0 calls.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void runDemo("crash")}
              className="w-full rounded-full bg-[#0d0d0d] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#262626] disabled:opacity-50"
            >
              {busy === "crash" ? "Firing..." : "Fire Crash Recovery"}
            </button>
          </article>
        </div>
      </section>

      <section className="mt-10 rounded-3xl border border-[#ebebeb] bg-white p-7">
        <h2 className="mb-3 text-[18px] font-bold text-[#0d0d0d]">Failures by Tool</h2>
        {metrics && Object.keys(metrics.failures_by_tool).length > 0 ? (
          <table className="w-full border-collapse text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-[#ebebeb] text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373]">
                <th className="py-2.5">Tool</th>
                <th className="py-2.5">Failed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f0f0]">
              {Object.entries(metrics.failures_by_tool).map(([tool, count]) => (
                <tr key={tool}>
                  <td className="py-2.5 font-mono text-[12px]">{tool}</td>
                  <td className="py-2.5">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-[14px] text-[#737373]">
            No failed Actions for <span className="font-mono text-[12px]">{adapter}</span>.
          </p>
        )}
      </section>
    </div>
  );
}
