export default function RoadmapLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading roadmap">
      <div className="space-y-2">
        <div className="h-8 w-40 rounded bg-[var(--surface)]" />
        <div className="h-4 w-64 rounded bg-[var(--surface)]" />
      </div>
      <div className="space-y-3">
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
        <div className="h-16 rounded-[var(--radius-sm)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
