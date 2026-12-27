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
    <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[36px] font-extrabold tracking-[-0.04em] text-[#0d0d0d] sm:text-[44px]">
            Ledger
          </h1>
          <p className="mt-1 text-[15px] text-[#666666]">
            Permanent Postgres history. Opening this page makes <strong>0</strong> provider calls.
          </p>
        </div>
        <span className="rounded-full bg-[#f5f5f5] px-4 py-1.5 text-[13px] font-semibold text-[#525252] tabular-nums">
          {actions.length} records
        </span>
      </div>

      {flash && (
        <div
          role="status"
          className={`mb-6 rounded-2xl border px-5 py-3.5 text-[14px] font-medium ${
            flash.level === "confirmed"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : flash.level === "failed"
                ? "border-red-200 bg-red-50 text-red-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {flash.msg}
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

      <div className="overflow-x-auto rounded-3xl border border-[#ebebeb] bg-white">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#ebebeb] bg-[#f7f7f7] text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373]">
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5">Adapter</th>
              <th className="px-5 py-3.5">Order / Key</th>
              <th className="px-5 py-3.5">Checks</th>
              <th className="px-5 py-3.5">Notes</th>
              <th className="px-5 py-3.5">Updated</th>
              <th className="px-5 py-3.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0f0f0] tabular-nums">
            {actions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-[#737373]">
                  No Actions yet. Book a table or run a fault demo.
                </td>
              </tr>
            ) : (
              actions.map((a) => (
                <tr key={a.id} className="align-top transition hover:bg-[#fafafa]">
                  <td className="px-5 py-4">
                    {a.status === "confirmed" ? (
                      <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-bold text-emerald-700">
                        &#10003; Confirmed
                      </span>
                    ) : a.status === "unknown" || a.status === "pending" ? (
                      <span className="inline-block rounded-full bg-amber-50 px-2.5 py-1 text-[12px] font-bold text-amber-800">
                        {a.status}
                      </span>
                    ) : (
                      <span className="inline-block rounded-full bg-red-50 px-2.5 py-1 text-[12px] font-bold text-red-700">
                        Failed
                      </span>
                    )}
                    {a.needs_human && (
                      <div className="mt-1 text-[11px] font-bold text-amber-700">
                        needs_human
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-[#f5f5f5] px-2.5 py-1 text-[12px] font-semibold text-[#525252]">
                      {a.adapter}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono text-[12px]">
                    <div className={a.vendor_order_id ? "text-[#0d0d0d]" : "text-[#a3a3a3]"}>
                      {a.vendor_order_id || "no orderId"}
                    </div>
                    <div className="text-[11px] text-[#8c8c8c]">{a.idempotency_key}</div>
                  </td>
                  <td className="px-5 py-4 text-[#525252]">{a.check_count} / 7</td>
                  <td className="px-5 py-4">
                    {a.status === "unknown" && (
                      <div className="font-semibold text-[#0d0d0d]">
                        Checking — don&apos;t book again.
                      </div>
                    )}
                    {a.needs_human && (
                      <div className="text-[12px] text-[#666666]">
                        Check Swiggy app or call <span className="font-mono">080-67466729</span>.
                      </div>
                    )}
                    {a.failure_reason && (
                      <div className="text-[12px] text-[#737373]">{a.failure_reason}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-mono text-[12px] text-[#8c8c8c]">
                    {a.updated_at.slice(0, 19).replace("T", " ")}
                  </td>
                  <td className="px-5 py-4">
                    {a.status === "unknown" && a.vendor_order_id && a.check_count < 7 ? (
                      <button
                        type="button"
                        disabled={checkingId === a.id}
                        onClick={() => void checkStatus(a.id)}
                        className="rounded-full bg-[#0d0d0d] px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#262626] disabled:opacity-50"
                      >
                        {checkingId === a.id ? "Checking..." : "Check Status"}
                      </button>
                    ) : (
                      <span className="text-[12px] text-[#a3a3a3]">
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
