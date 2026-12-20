export default function SettingsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-36 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      <div className="space-y-4">
        <div className="h-11 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-11 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-24 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
