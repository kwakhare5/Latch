export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export interface ActionItem {
  id: string;
  user_id: string;
  adapter: string;
  tool_name: string;
  idempotency_key: string;
  status: "pending" | "confirmed" | "unknown" | "failed" | "superseded";
  vendor_order_id: string | null;
  cart_key: string | null;
  amount_inr: number | null;
  payment_state: string | null;
  check_count: number;
  needs_human: boolean;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProofMetrics {
  total_actions: number;
  confirmed: number;
  unknown: number;
  failed: number;
  pending: number;
  needs_human: number;
  unknown_rate: number | null;
  median_settle_seconds: number | null;
  failures_by_tool: Record<string, number>;
}

export interface Restaurant {
  id: string;
  name: string;
  area: string;
  cuisine: string;
  rating: number;
  cost_for_two?: number;
}

export interface Slot {
  time: string;
  deal_id: string;
  label: string;
  amount_inr?: number;
}

export interface SessionStats {
  duplicates_blocked: number;
  booking_calls: number;
  confirmed_this_session: number;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}
