export default function GapsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-4 w-64 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
      <div className="h-11 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      <div className="space-y-3">
        <div className="h-20 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-20 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
