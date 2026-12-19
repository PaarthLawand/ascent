import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { cards, gapEntries, topics, type GapSource } from "@/db/schema";
import { addDays, todayStr } from "@/lib/date";
import { desc, eq } from "drizzle-orm";

export async function GET() {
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

  const items = allGaps.map((g) => {
    const topic = g.topicId ? topicMap.get(g.topicId) : null;
    const card = g.linkedCardId ? cardMap.get(g.linkedCardId) : null;
    return {
      ...g,
      topicName: topic?.name ?? "General",
      category: topic?.category ?? "Other",
      cardIntervalDays: card?.intervalDays ?? 1,
      cardDueDate: card?.dueDate ?? null,
      isClosed: card ? card.intervalDays >= 7 || card.timesCorrect >= 2 : false,
    };
  });

  return NextResponse.json({ gaps: items });
}

export async function POST(request: Request) {
  ensureSeeded();
  const body = await request.json();

  const title = String(body?.title ?? "").trim();
  const whatIGotWrong = String(body?.whatIGotWrong ?? "").trim();
  const correctUnderstanding = String(body?.correctUnderstanding ?? "").trim();
  const source = (body?.source ?? "practice") as GapSource;
  const rawTopicId = body?.topicId ? Number(body.topicId) : null;

  if (!title || !whatIGotWrong || !correctUnderstanding) {
    return NextResponse.json(
      { error: "Title, what you got wrong, and correct understanding are required." },
      { status: 400 }
    );
  }

  // Fallback to first topic if none selected so the linked Card always has a valid topicId
  let cardTopicId = rawTopicId;
  if (!cardTopicId) {
    const firstTopic = db.select({ id: topics.id }).from(topics).limit(1).get();
    cardTopicId = firstTopic?.id ?? 1;
  }

  const today = todayStr();
  const nowIso = new Date().toISOString();

  // New gap cards are due in 1 day (tomorrow), then 3, 7, 14, 30
  const dueDate = addDays(today, 1);

  const insertedCard = db
    .insert(cards)
    .values({
      topicId: cardTopicId,
      question: `${title}\n\n(Watch out for: ${whatIGotWrong})`,
      answer: correctUnderstanding,
      source: "gap_log",
      createdAt: nowIso,
      ease: 2.5,
      intervalDays: 1,
      repetitions: 0,
      dueDate,
      timesCorrect: 0,
      timesWrong: 0,
    })
    .returning({ id: cards.id })
    .get();

  const insertedGap = db
    .insert(gapEntries)
    .values({
      topicId: rawTopicId,
      title,
      whatIGotWrong,
      correctUnderstanding,
      source: ["practice", "mock", "OA", "interview"].includes(source)
        ? source
        : "practice",
      createdAt: nowIso,
      linkedCardId: insertedCard.id,
    })
    .returning()
    .get();

  return NextResponse.json({
    ok: true,
    gap: insertedGap,
    cardId: insertedCard.id,
    dueDate,
  });
}
