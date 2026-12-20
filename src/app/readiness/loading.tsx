export default function ReadinessLoading() {
  return (
    <div className="space-y-7 animate-pulse" aria-busy="true" aria-label="Loading readiness">
      <div className="space-y-2">
        <div className="h-8 w-44 rounded bg-[var(--surface)]" />
        <div className="h-4 w-56 rounded bg-[var(--surface)]" />
      </div>
      <div className="h-40 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)]" />
      <div className="space-y-3">
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
