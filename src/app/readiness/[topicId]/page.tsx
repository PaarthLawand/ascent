import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  cards,
  problemLogs,
  roadmapItems,
  subtopics,
  topics,
} from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { MASTERY_LABELS } from "@/lib/engine/mastery";
import { ExternalLink } from "lucide-react";
import { SubtopicList } from "@/components/SubtopicList";
import { ProblemLogger } from "@/components/ProblemLogger";
import { ListRow } from "@/components/ui/ListRow";

export const dynamic = "force-dynamic";

export default async function TopicDetailPage({
  params,
}: {
  params: Promise<{ topicId: string }>;
}) {
  ensureTablesExist();
  const { topicId } = await params;
  const id = Number(topicId);
  if (!Number.isFinite(id)) notFound();

  const topic = db.select().from(topics).where(eq(topics.id, id)).get();
  if (!topic) notFound();

  const topicItems = db
    .select()
    .from(roadmapItems)
    .where(eq(roadmapItems.topicId, id))
    .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
    .all();

  const topicSubtopics = db
    .select()
    .from(subtopics)
    .where(eq(subtopics.topicId, id))
    .all();

  const topicCards = db
    .select()
    .from(cards)
    .where(eq(cards.topicId, id))
    .all();

  const recentProblems = db
    .select()
    .from(problemLogs)
    .where(eq(problemLogs.topicId, id))
    .orderBy(desc(problemLogs.date), desc(problemLogs.id))
    .limit(10)
    .all();

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <Link
          href="/readiness"
          className="inline-flex items-center min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          Back to readiness map
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
              {topic.name}
            </h1>
            <p className="text-sm text-[var(--ink-muted)] mt-0.5 tabular-nums">
              {topic.category}, level {topic.masteryLevel} (
              {MASTERY_LABELS[topic.masteryLevel]})
              {topic.lastPracticedAt
                ? `, last practiced ${topic.lastPracticedAt.slice(0, 10)}`
                : ""}
            </p>
          </div>

          {topicCards.length > 0 && (
            <Link
              href={`/review?topicId=${topic.id}`}
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-sm font-semibold shrink-0"
            >
              Start quick quiz ({topicCards.length})
            </Link>
          )}
        </div>
      </header>

      {/* Roadmap Items */}
      <section>
        <div className="flex items-baseline justify-between mb-1">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Roadmap items
          </h2>
          <Link
            href="/roadmap"
            className="text-xs text-[var(--primary-text)] hover:underline min-h-[44px] inline-flex items-center"
          >
            Edit on roadmap
          </Link>
        </div>

        {topicItems.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-3 border-t border-[var(--hairline)]">
            No roadmap items under this topic yet.
          </p>
        ) : (
          <div className="border-t border-[var(--hairline)]">
            {topicItems.map((it) => (
              <ListRow
                key={it.id}
                className="flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {it.title}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {it.type}
                    {it.resourceName ? `, ${it.resourceName}` : ""}
                  </div>
                  {it.resourceUrl && (
                    <a
                      href={it.resourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[var(--primary-text)] hover:underline mt-0.5"
                    >
                      Open resource
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <span className="text-xs text-[var(--ink-muted)] capitalize shrink-0">
                  {it.status.replace("_", " ")}
                </span>
              </ListRow>
            ))}
          </div>
        )}
      </section>

      {topicSubtopics.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Subtopics
          </h2>
          <SubtopicList items={topicSubtopics} />
        </section>
      )}

      {/* Problems */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)]">
          Problems logged
        </h2>
        <ProblemLogger topicId={topic.id} topicName={topic.name} />

        {recentProblems.length > 0 && (
          <div className="border-t border-[var(--hairline)]">
            {recentProblems.map((p) => (
              <ListRow
                key={p.id}
                className="flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {p.title}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {p.platform}, {p.difficulty}, {p.timeTakenMin} min,{" "}
                    {p.neededHint ? "with hint" : "no hints"}
                  </div>
                </div>
                <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                  {p.date}
                </span>
              </ListRow>
            ))}
          </div>
        )}
      </section>

      {/* Cards */}
      <section>
        <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
          Revision cards ({topicCards.length})
        </h2>
        {topicCards.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-3 border-t border-[var(--hairline)]">
            No cards in this topic yet. Complete an item or log a gap to create
            one.
          </p>
        ) : (
          <div className="border-t border-[var(--hairline)]">
            {topicCards.map((c) => (
              <ListRow key={c.id} className="space-y-1">
                <p className="text-sm font-medium text-[var(--ink)] measure">
                  {c.question}
                </p>
                <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                  {c.intervalDays} day interval, next review {c.dueDate}
                </p>
              </ListRow>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
