export function SandboxNotice() {
  return (
    <div
      role="status"
      className="sticky top-0 z-50 border-b border-[#f0c5a6] bg-brand-subtle px-5 py-3 text-center text-[14px] leading-snug text-ink"
    >
      <div className="container-content flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[12px] font-semibold text-status-warning ring-1 ring-[#f0c5a6]">
          <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
          Sandbox mode
        </span>
        <span className="font-medium text-ink-strong">
          Built on Swiggy Dineout MCP. Live bookings unlock once Swiggy approves
          production access.
        </span>
      </div>
    </div>
  );
}
