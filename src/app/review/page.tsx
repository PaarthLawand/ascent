import Link from "next/link";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { cards, topics } from "@/db/schema";
import { todayStr } from "@/lib/date";
import { asc, eq, lte } from "drizzle-orm";
import { CardReviewer, type ReviewCardItem } from "@/components/CardReviewer";

export const dynamic = "force-dynamic";

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ topicId?: string }>;
}) {
  ensureSeeded();
  const params = await searchParams;
  const topicId = params.topicId ? Number(params.topicId) : null;
  const today = todayStr();

  const allTopics = db.select().from(topics).all();
  const topicMap = new Map(allTopics.map((t) => [t.id, t.name]));

  const rawCards = topicId
    ? db
        .select()
        .from(cards)
        .where(eq(cards.topicId, topicId))
        .orderBy(asc(cards.dueDate), asc(cards.id))
        .all()
    : db
        .select()
        .from(cards)
        .where(lte(cards.dueDate, today))
        .orderBy(asc(cards.dueDate), asc(cards.id))
        .limit(20)
        .all();

  const items: ReviewCardItem[] = rawCards.map((c) => ({
    id: c.id,
    topicId: c.topicId,
    topicName: topicMap.get(c.topicId) ?? "General",
    question: c.question,
    answer: c.answer,
    source: c.source,
  }));

  const topicTitle = topicId ? topicMap.get(topicId) ?? "Topic" : null;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href={topicId ? `/readiness/${topicId}` : "/"}
          className="inline-flex items-center min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          {topicId ? "Back to topic" : "Back to today"}
        </Link>
        <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
          {topicTitle ? `Quick quiz: ${topicTitle}` : "Card review"}
        </h1>
        <p className="text-sm text-[var(--ink-muted)] measure">
          Recall first, then reveal. Honest grading updates your mastery.
        </p>
      </header>

      <div className="border-t border-[var(--hairline)]">
        <CardReviewer cards={items} />
      </div>
    </div>
  );
}
