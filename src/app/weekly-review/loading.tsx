export default function WeeklyReviewLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      <div className="grid grid-cols-3 gap-4">
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
      <div className="h-24 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
    </div>
  );
}
