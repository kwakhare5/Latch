"use client";

import { useEffect, useState } from "react";
import { apiFetch, type ActionItem } from "@/lib/api";

export default function LedgerPage() {
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [flash, setFlash] = useState<{ msg: string; level: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  async function loadLedger() {
    setError(null);
    try {
      const data = await apiFetch<{ actions: ActionItem[] }>("/api/ledger");
      setActions(data.actions);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach local FastAPI backend on port 8000."
      );
    }
  }

  useEffect(() => {
    void loadLedger();
  }, []);

  async function checkStatus(id: string) {
    setCheckingId(id);
    setFlash(null);
    setError(null);
    try {
      const data = await apiFetch<{ message: string; level: string }>(
        `/api/ledger/${encodeURIComponent(id)}/check`,
        { method: "POST" }
      );
      setFlash({ msg: data.message, level: data.level });
      await loadLedger();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status check failed.");
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950">
            Ledger
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Permanent history from Postgres. Opening this page makes{" "}
            <strong>0</strong> provider calls.
          </p>
        </div>
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700 tabular-nums">
          {actions.length} records
        </span>
      </div>

      {flash && (
        <div
          role="status"
          className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${
            flash.level === "confirmed"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : flash.level === "failed"
                ? "border-red-300 bg-red-50 text-red-800"
                : "border-amber-300 bg-amber-50 text-amber-800"
          }`}
        >
          {flash.msg}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Adapter</th>
              <th className="px-4 py-3">Order / Key</th>
              <th className="px-4 py-3">Checks</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 tabular-nums">
            {actions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-zinc-500">
                  No Actions yet. Book a table or run a fault demo.
                </td>
              </tr>
            ) : (
              actions.map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="px-4 py-3">
                    {a.status === "confirmed" ? (
                      <span className="inline-block rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        &#10003; Confirmed
                      </span>
                    ) : a.status === "unknown" || a.status === "pending" ? (
                      <span className="inline-block rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                        {a.status}
                      </span>
                    ) : (
                      <span className="inline-block rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700">
                        Failed
                      </span>
                    )}
                    {a.needs_human && (
                      <div className="mt-1 text-[11px] font-bold text-amber-700">
                        needs_human
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                      {a.adapter}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <div className={a.vendor_order_id ? "text-zinc-900" : "text-zinc-400"}>
                      {a.vendor_order_id || "no orderId"}
                    </div>
                    <div className="text-[11px] text-zinc-500">{a.idempotency_key}</div>
                  </td>
                  <td className="px-4 py-3 text-zinc-700">{a.check_count} / 7</td>
                  <td className="px-4 py-3">
                    {a.status === "unknown" && (
                      <div className="font-semibold text-zinc-900">
                        Checking — don&apos;t book again.
                      </div>
                    )}
                    {a.needs_human && (
                      <div className="text-xs text-zinc-600">
                        Check Swiggy app or call <span className="font-mono">080-67466729</span>.
                      </div>
                    )}
                    {a.failure_reason && (
                      <div className="text-xs text-zinc-500">{a.failure_reason}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-500">
                    {a.updated_at.slice(0, 19).replace("T", " ")}
                  </td>
                  <td className="px-4 py-3">
                    {a.status === "unknown" && a.vendor_order_id && a.check_count < 7 ? (
                      <button
                        type="button"
                        disabled={checkingId === a.id}
                        onClick={() => void checkStatus(a.id)}
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-900 transition hover:bg-zinc-50 disabled:opacity-50"
                      >
                        {checkingId === a.id ? "Checking..." : "Check Status"}
                      </button>
                    ) : (
                      <span className="text-xs text-zinc-400">
                        {a.status === "unknown" && !a.vendor_order_id
                          ? "No order ID"
                          : a.status === "unknown" && a.check_count >= 7
                            ? "Max checks"
                            : "—"}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
