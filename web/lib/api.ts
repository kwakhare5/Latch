export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export type ActionStatus = "pending" | "unknown" | "confirmed" | "failed";

export interface LedgerAction {
  id: string;
  user_id: string;
  adapter: "stub" | "dineout" | string;
  tool_name: string;
  idempotency_key: string;
  status: ActionStatus;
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

export interface OverviewResponse {
  adapter_mode: "stub" | "dineout" | string;
  metrics: ProofMetrics;
}

export interface Restaurant {
  id?: string;
  restaurant_id?: string;
  name?: string;
  cuisine?: string;
  area?: string;
  locality?: string;
  rating?: number;
  cost_for_two?: number;
  is_free?: boolean;
  [key: string]: unknown;
}

export interface Slot {
  time?: string;
  slot_time?: string;
  deal_id?: string;
  amount_inr?: number;
  label?: string;
  available?: boolean;
  is_free?: boolean;
  fee_inr?: number;
  [key: string]: unknown;
}

export interface RestaurantsResponse {
  adapter_mode: string;
  user_id: string;
  is_authenticated: boolean;
  restaurants: Restaurant[];
  error?: string;
}

export interface SlotsResponse {
  restaurant: Restaurant;
  slots: Slot[];
  error?: string;
}

export interface BookResponse {
  action: LedgerAction;
  deduplicated: boolean;
  error?: string;
}

export interface LedgerResponse {
  adapter_mode: string;
  actions: LedgerAction[];
}

export interface LedgerCheckResponse {
  action?: LedgerAction;
  message?: string;
  level?: "confirmed" | "failed" | "unknown";
  error?: string;
}

export interface ProofResponse {
  adapter_mode: string;
  selected_adapter: "stub" | "dineout";
  metrics: ProofMetrics;
  session_stats: {
    duplicates_blocked: number;
    booking_calls: number;
    confirmed_this_session: number;
  };
  calls_per_confirmed: number | null;
}

export interface FaultDemoResponse {
  title: string;
  level: "confirmed" | "unknown" | "failed";
  result: string;
  calls_made?: number;
  deduped_count?: number;
  action?: LedgerAction;
  error?: string;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  overview: () => fetchJson<OverviewResponse>("/api/overview"),
  restaurants: (q: string) =>
    fetchJson<RestaurantsResponse>(
      `/api/restaurants?q=${encodeURIComponent(q)}`
    ),
  slots: (restaurantId: string, date: string, guests: number) =>
    fetchJson<SlotsResponse>(
      `/api/restaurants/${encodeURIComponent(restaurantId)}/slots?date=${encodeURIComponent(
        date
      )}&guests=${guests}`
    ),
  book: (body: {
    restaurant_id: string;
    date: string;
    slot_time: string;
    guests: number;
    deal_id?: string;
    amount_inr?: number;
  }) =>
    fetchJson<BookResponse>("/api/book", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  ledger: () => fetchJson<LedgerResponse>("/api/ledger"),
  checkLedgerAction: (actionId: string) =>
    fetchJson<LedgerCheckResponse>(`/api/ledger/${actionId}/check`, {
      method: "POST",
    }),
  proof: (adapter: "stub" | "dineout") =>
    fetchJson<ProofResponse>(`/api/proof?adapter=${adapter}`),
  demoDoubleTap: () =>
    fetchJson<FaultDemoResponse>("/api/proof/demo/double-tap", {
      method: "POST",
    }),
  demoTimeout: () =>
    fetchJson<FaultDemoResponse>("/api/proof/demo/timeout", {
      method: "POST",
    }),
  demoCrash: () =>
    fetchJson<FaultDemoResponse>("/api/proof/demo/crash", {
      method: "POST",
    }),
};
