import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { cards, gapEntries, topics } from "@/db/schema";
import { desc } from "drizzle-orm";
import { GapLogClient, type GapListItem } from "@/components/GapLogClient";

export const dynamic = "force-dynamic";

export default function GapsPage() {
  ensureSeeded();
  const allGaps = db
    .select()
    .from(gapEntries)
    .orderBy(desc(gapEntries.createdAt), desc(gapEntries.id))
    .all();
  const allTopics = db.select().from(topics).all();
  const allCards = db.select().from(cards).all();

  const topicMap = new Map(allTopics.map((t) => [t.id, t]));
  const cardMap = new Map(allCards.map((c) => [c.id, c]));

  const items: GapListItem[] = allGaps.map((g) => {
    const topic = g.topicId ? topicMap.get(g.topicId) : null;
    const card = g.linkedCardId ? cardMap.get(g.linkedCardId) : null;
    return {
      id: g.id,
      title: g.title,
      whatIGotWrong: g.whatIGotWrong,
      correctUnderstanding: g.correctUnderstanding,
      source: g.source,
      createdAt: g.createdAt,
      topicName: topic?.name ?? "General",
      category: topic?.category ?? "Other",
      cardIntervalDays: card?.intervalDays ?? 1,
      cardDueDate: card?.dueDate ?? null,
      isClosed: card ? card.intervalDays >= 7 || card.timesCorrect >= 2 : false,
    };
  });

  return <GapLogClient gaps={items} />;
}
