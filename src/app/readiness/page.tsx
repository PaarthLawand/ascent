import Link from "next/link";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { topics } from "@/db/schema";
import { getReadinessSummary } from "@/lib/stats";
import { applyGentleDecay } from "@/lib/engine/mastery";
import { daysBetween, todayStr } from "@/lib/date";
import { ConstellationCanvas } from "@/components/ConstellationCanvas";

export const dynamic = "force-dynamic";

export default function ReadinessPage() {
  ensureTablesExist();
  applyGentleDecay();
  const { overallPct, topics: summaryTopics } = getReadinessSummary();

  if (summaryTopics.length === 0) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="font-display text-[28px] font-semibold text-[var(--text)]">
            Constellation map
          </h1>
          <p className="text-[15px] text-[var(--muted)] mt-1 measure">
            Each topic becomes a star as you build your roadmap.
          </p>
        </header>

        <section className="rounded-[var(--radius-lg)] bg-[var(--raised)] border border-[var(--line)] p-6 space-y-4">
          <p className="text-[15px] text-[var(--text)] measure">
            Your map is empty. Add topics and items on your roadmap to plot your
            first stars.
          </p>
          <Link
            href="/roadmap"
            className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-[15px] font-semibold"
          >
            Set up roadmap
          </Link>
        </section>
      </div>
    );
  }

  const today = todayStr();
  const rawTopics = db.select().from(topics).all();
  const rawById = new Map(rawTopics.map((t) => [t.id, t]));

  const starTopics = summaryTopics.map((t) => {
    const raw = rawById.get(t.id);
    let prereqs: number[] = [];
    if (raw?.prerequisiteIds) {
      try {
        prereqs = JSON.parse(raw.prerequisiteIds) as number[];
      } catch {
        prereqs = [];
      }
    }
    const untouched14Days = Boolean(
      raw?.lastPracticedAt &&
        daysBetween(raw.lastPracticedAt.slice(0, 10), today) >= 14
    );
    return {
      id: t.id,
      name: t.name,
      category: t.category,
      masteryLevel: t.masteryLevel,
      isActive: Boolean(raw?.isActive),
      itemsDone: t.itemsDone,
      itemsTotal: t.itemsTotal,
      topicPct: t.topicPct,
      untouched14Days,
      prerequisiteIds: prereqs,
    };
  });

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-[28px] font-semibold text-[var(--text)]">
          Constellation map
        </h1>
        <p className="text-[14px] text-[var(--muted)] tabular-nums">
          {overallPct}% overall across {starTopics.length} stars
        </p>
      </header>

      <ConstellationCanvas topics={starTopics} />
    </div>
  );
}
