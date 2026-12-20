export default function ReviewLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-44 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      <div className="h-44 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)]" />
    </div>
  );
}
