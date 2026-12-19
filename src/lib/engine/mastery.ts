import { db } from "@/db";
import { cards, revisionSchedules, roadmapItems, topics } from "@/db/schema";
import { addDays, daysBetween, todayStr } from "@/lib/date";
import { eq } from "drizzle-orm";
import type { ReviewGrade } from "./scheduler";

export const MASTERY_LABELS: Record<number, string> = {
  0: "Not started",
  1: "Seen",
  2: "Can recall with effort",
  3: "Solid",
  4: "Interview-ready",
};

/**
 * Gently decays topics untouched for 30+ days by at most 1 level per 30-day window.
 * Never punishes or wipes out progress.
 */
export function applyGentleDecay(today: string = todayStr()) {
  const allTopics = db.select().from(topics).all();

  for (const topic of allTopics) {
    if (topic.masteryLevel > 0 && topic.lastPracticedAt) {
      const lastDate = topic.lastPracticedAt.slice(0, 10);
      const elapsed = daysBetween(lastDate, today);
      if (elapsed >= 30) {
        const nextLevel = Math.max(0, topic.masteryLevel - 1);
        const shiftedPracticedAt = addDays(lastDate, 30);
        db.update(topics)
          .set({
            masteryLevel: nextLevel,
            lastPracticedAt: shiftedPracticedAt,
          })
          .where(eq(topics.id, topic.id))
          .run();
      }
    }
  }
}

/**
 * Mastery goes UP only through passing recall cards, passing item revisions,
 * or solving problems without hints — never from merely marking items done.
 */
export function evaluateTopicMasteryOnCardReview(
  topicId: number,
  grade: ReviewGrade,
  today: string = todayStr()
) {
  const topic = db.select().from(topics).where(eq(topics.id, topicId)).get();
  if (!topic) return;

  if (grade === "missed") {
    db.update(topics)
      .set({ lastPracticedAt: today })
      .where(eq(topics.id, topicId))
      .run();
    return;
  }

  const topicCards = db
    .select()
    .from(cards)
    .where(eq(cards.topicId, topicId))
    .all();

  const passedCards = topicCards.filter((c) => c.timesCorrect >= 1);
  const solidCards = topicCards.filter((c) => c.intervalDays >= 3);

  let nextLevel = topic.masteryLevel;
  let nextLevel3PassAt = topic.lastLevel3PassAt;

  if (topic.masteryLevel === 0) {
    nextLevel = grade === "got_it" ? 2 : 1;
  } else if (topic.masteryLevel === 1 && grade === "got_it") {
    nextLevel = 2;
  } else if (
    topic.masteryLevel === 2 &&
    grade === "got_it" &&
    (solidCards.length >= 2 || passedCards.length >= 3)
  ) {
    nextLevel = 3;
    nextLevel3PassAt = today;
  } else if (
    topic.masteryLevel === 3 &&
    grade === "got_it" &&
    topic.lastLevel3PassAt &&
    daysBetween(topic.lastLevel3PassAt.slice(0, 10), today) >= 14
  ) {
    nextLevel = 4;
  }

  db.update(topics)
    .set({
      masteryLevel: nextLevel,
      lastPracticedAt: today,
      lastLevel3PassAt: nextLevel3PassAt,
    })
    .where(eq(topics.id, topicId))
    .run();
}

export function evaluateTopicMasteryOnItemRevision(
  topicId: number,
  result: ReviewGrade,
  today: string = todayStr()
) {
  const topic = db.select().from(topics).where(eq(topics.id, topicId)).get();
  if (!topic) return;

  if (result === "missed") {
    db.update(topics)
      .set({ lastPracticedAt: today })
      .where(eq(topics.id, topicId))
      .run();
    return;
  }

  const topicItems = db
    .select({ id: roadmapItems.id })
    .from(roadmapItems)
    .where(eq(roadmapItems.topicId, topicId))
    .all();
  const itemIds = new Set(topicItems.map((i) => i.id));

  const allRevs = db
    .select()
    .from(revisionSchedules)
    .all()
    .filter((r) => itemIds.has(r.itemId));
  const passedRevs = allRevs.filter((r) => r.result === "got_it");

  let nextLevel = topic.masteryLevel;
  let nextLevel3PassAt = topic.lastLevel3PassAt;

  if (topic.masteryLevel === 0) {
    nextLevel = result === "got_it" ? 2 : 1;
  } else if (topic.masteryLevel === 1 && result === "got_it") {
    nextLevel = 2;
  } else if (
    topic.masteryLevel === 2 &&
    result === "got_it" &&
    passedRevs.length >= 2
  ) {
    nextLevel = 3;
    nextLevel3PassAt = today;
  } else if (
    topic.masteryLevel === 3 &&
    result === "got_it" &&
    topic.lastLevel3PassAt &&
    daysBetween(topic.lastLevel3PassAt.slice(0, 10), today) >= 14
  ) {
    nextLevel = 4;
  }

  db.update(topics)
    .set({
      masteryLevel: nextLevel,
      lastPracticedAt: today,
      lastLevel3PassAt: nextLevel3PassAt,
    })
    .where(eq(topics.id, topicId))
    .run();
}

export function evaluateTopicMasteryOnProblem(
  topicId: number,
  solved: boolean,
  neededHint: boolean,
  today: string = todayStr()
) {
  const topic = db.select().from(topics).where(eq(topics.id, topicId)).get();
  if (!topic) return;

  let nextLevel = topic.masteryLevel;
  let nextLevel3PassAt = topic.lastLevel3PassAt;

  if (solved && !neededHint) {
    if (topic.masteryLevel < 3) {
      nextLevel = 3;
      nextLevel3PassAt = today;
    } else if (
      topic.masteryLevel === 3 &&
      topic.lastLevel3PassAt &&
      daysBetween(topic.lastLevel3PassAt.slice(0, 10), today) >= 14
    ) {
      nextLevel = 4;
    }
  } else if (solved && neededHint) {
    if (topic.masteryLevel < 2) {
      nextLevel = 2;
    }
  } else {
    if (topic.masteryLevel === 0) {
      nextLevel = 1;
    }
  }

  db.update(topics)
    .set({
      masteryLevel: nextLevel,
      lastPracticedAt: today,
      lastLevel3PassAt: nextLevel3PassAt,
    })
    .where(eq(topics.id, topicId))
    .run();
}
