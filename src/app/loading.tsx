export default function Loading() {
  return (
    <div className="space-y-7 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-52 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)]" />
      <div className="h-12 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)]" />
      <div className="space-y-3">
        <div className="h-5 w-36 rounded bg-[var(--surface)]" />
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
