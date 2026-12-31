export function SandboxNotice() {
  return (
    <div
      role="status"
      className="border-b border-[#f0c5a6] bg-brand-subtle px-5 py-3 text-center text-[14px] leading-snug text-ink"
    >
      <span className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[12px] font-semibold text-status-warning ring-1 ring-[#f0c5a6]">
          <span
            className="h-2 w-2 rounded-full bg-brand"
            aria-hidden="true"
          />
          Sandbox mode
        </span>
        <span className="font-medium text-ink-strong">
          Built on Swiggy Dineout MCP. Live bookings unlock once Swiggy approves
          production access.
        </span>
      </span>
    </div>
  );
}
