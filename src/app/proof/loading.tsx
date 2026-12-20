export default function ProofLoading() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading proof wall">
      <div className="space-y-2">
        <div className="h-8 w-36 rounded bg-[var(--surface)]" />
        <div className="h-4 w-48 rounded bg-[var(--surface)]" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 py-4 border-t border-b border-[var(--hairline)]">
        <div className="h-14 rounded bg-[var(--surface)]" />
        <div className="h-14 rounded bg-[var(--surface)]" />
        <div className="h-14 rounded bg-[var(--surface)]" />
      </div>
      <div className="space-y-3">
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
