# Strict adapter contract and explicit mode swap

Latch defines one provider-neutral `BookingAdapter` protocol (`app/adapters/base.py`) with normalized outcomes (`Confirmed`, `Failed`, `Unknown`, `RateLimited`) and neutral write methods (`place_booking`, `start_cart`, `finalize_order`). An explicit `ADAPTER_MODE=stub|dineout` env var (default `stub`) selects the active adapter: `StubAdapter` runs in-process for fast local development and proof tests, while `DineoutAdapter` owns the raw Swiggy MCP tool strings (`book_table`, `create_cart`, `confirm_order`). If `ADAPTER_MODE=dineout` fails, Latch fails loud and never silently falls back to `StubAdapter`, preventing fake confirmations during live outages.

## Considered Options

- **Separate FastMCP HTTP stub server:** Rejected for v1 because it adds an extra process, port, and failure mode while testing the same safety logic.
- **Silent fallback to stub when Swiggy errors:** Rejected because returning fake confirmations when a real booking call fails violates Latch's core trust guarantee.
- **Let `guard.py` contain Swiggy tool strings directly:** Rejected because it couples the core engine to one vendor's MCP names and complicates swapping to Dineout or Scenes.
