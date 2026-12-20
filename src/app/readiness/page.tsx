import Link from "next/link";
import { getReadinessSummary } from "@/lib/stats";
import { applyGentleDecay, MASTERY_LABELS } from "@/lib/engine/mastery";
import { ReadinessView } from "@/components/ReadinessView";

export const dynamic = "force-dynamic";

export default function ReadinessPage() {
  applyGentleDecay();
  const { overallPct, categories, topics } = getReadinessSummary();

  if (topics.length === 0) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold text-[var(--ink)]">
            Readiness map
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1 measure">
            Computed from your roadmap topics, item completion, and revision
            results.
          </p>
        </header>

        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-4">
          <p className="text-sm text-[var(--ink)] measure">
            Your map is empty. Add topics and items on your roadmap to see your
            range.
          </p>
          <Link
            href="/roadmap"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-sm font-semibold"
          >
            Set up roadmap
          </Link>
        </section>
      </div>
    );
  }

  const weakIds = [...topics]
    .filter((t) => t.masteryLevel <= 1)
    .sort((a, b) => {
      if (a.masteryLevel !== b.masteryLevel)
        return a.masteryLevel - b.masteryLevel;
      return b.weight - a.weight;
    })
    .slice(0, 4)
    .map((t) => t.id);

  const enrichedTopics = topics.map((t) => ({
    ...t,
    label: MASTERY_LABELS[t.masteryLevel] ?? "Not started",
  }));

  return (
    <ReadinessView
      overallPct={overallPct}
      categories={categories}
      topics={enrichedTopics}
      weakIds={weakIds}
    />
  );
}
