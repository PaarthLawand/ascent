export default function LogsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-40 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      <div className="space-y-3">
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-14 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
