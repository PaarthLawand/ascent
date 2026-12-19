import Link from "next/link";
import { getReadinessSummary } from "@/lib/stats";
import { applyGentleDecay, MASTERY_LABELS } from "@/lib/engine/mastery";
import { MountainRange } from "@/components/MountainRange";
import { ListRow } from "@/components/ui/ListRow";

export const dynamic = "force-dynamic";

export default function ReadinessPage() {
  applyGentleDecay();
  const { overallPct, categories, topics } = getReadinessSummary();

  if (topics.length === 0) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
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

  const weakestIds = new Set(
    [...topics]
      .filter((t) => t.masteryLevel <= 1)
      .sort((a, b) => {
        if (a.masteryLevel !== b.masteryLevel)
          return a.masteryLevel - b.masteryLevel;
        return b.weight - a.weight;
      })
      .slice(0, 4)
      .map((t) => t.id)
  );

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
          Readiness map
        </h1>
        <p className="text-sm text-[var(--ink-muted)] tabular-nums">
          {overallPct}% overall readiness across {topics.length} topics
        </p>
      </header>

      {/* Mountain Range SVG */}
      <MountainRange topics={topics} weakIds={weakestIds} />

      {/* Category summary */}
      <section>
        <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
          By category
        </h2>
        <div className="border-t border-[var(--hairline)]">
          {categories
            .filter((c) => c.topicCount > 0)
            .map((cat) => (
              <ListRow
                key={cat.category}
                className="flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {cat.category}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {cat.itemsDone} of {cat.itemsTotal} items done,{" "}
                    {cat.solidCount} solid
                  </div>
                </div>
                <span className="font-display text-lg font-semibold text-[var(--ink)] tabular-nums">
                  {cat.readinessPct}%
                </span>
              </ListRow>
            ))}
        </div>
      </section>

      {/* Topics by Category */}
      <section className="space-y-6">
        {categories.map((cat) => {
          const catTopics = topics.filter((t) => t.category === cat.category);
          if (catTopics.length === 0) return null;
          return (
            <div key={cat.category}>
              <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
                {cat.category}
              </h2>
              <div className="border-t border-[var(--hairline)]">
                {catTopics.map((topic) => {
                  const needsAttention = weakestIds.has(topic.id);
                  return (
                    <ListRow key={topic.id}>
                      <Link
                        href={`/readiness/${topic.id}`}
                        className="min-h-[44px] flex items-center justify-between gap-4 group"
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-sm sm:text-base font-medium text-[var(--ink)] group-hover:text-[var(--primary-text)] truncate ${
                              needsAttention
                                ? "underline decoration-[var(--attention)] decoration-2 underline-offset-4"
                                : ""
                            }`}
                          >
                            {topic.name}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                            Level {topic.masteryLevel} (
                            {MASTERY_LABELS[topic.masteryLevel]}),{" "}
                            {topic.itemsDone} of {topic.itemsTotal} items
                            {needsAttention ? ", needs attention" : ""}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-medium text-[var(--ink)] tabular-nums">
                            {topic.topicPct}%
                          </span>
                        </div>
                      </Link>
                    </ListRow>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
