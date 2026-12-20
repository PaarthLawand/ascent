import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  cards,
  logEntries,
  roadmapItems,
  sessions,
  topics,
  weeklyReviews,
} from "@/db/schema";
import { addDays, daysBetween, todayStr } from "@/lib/date";
import { desc, gte } from "drizzle-orm";
import {
  WeeklyReviewClient,
  type WeeklyReviewDTO,
  type WeeklyStatsDTO,
} from "@/components/WeeklyReviewClient";

export const dynamic = "force-dynamic";

function getWeekStart(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

export default function WeeklyReviewPage() {
  ensureTablesExist();
  const today = todayStr();
  const weekStart = addDays(today, -6);
  const calendarWeekStart = getWeekStart(today);

  const weekSessions = db
    .select({ date: sessions.date, tierCompleted: sessions.tierCompleted })
    .from(sessions)
    .where(gte(sessions.date, weekStart))
    .all();

  const weekLogs = db
    .select({ date: logEntries.date })
    .from(logEntries)
    .where(gte(logEntries.date, weekStart))
    .all();

  const activeDays = new Set<string>([
    ...weekSessions
      .filter((s) => s.tierCompleted !== "none")
      .map((s) => s.date),
    ...weekLogs.map((l) => l.date),
  ]).size;

  const allItems = db.select().from(roadmapItems).all();
  const itemsCompleted = allItems.filter(
    (i) => i.completedAt && i.completedAt.slice(0, 10) >= weekStart
  ).length;

  const allCards = db.select().from(cards).all();
  const cardsReviewed = allCards.filter(
    (c) => c.lastReviewedAt && c.lastReviewedAt.slice(0, 10) >= weekStart
  ).length;

  const allTopics = db.select().from(topics).all();
  const masteryUpdatedTopics = allTopics
    .filter(
      (t) => t.lastPracticedAt && t.lastPracticedAt.slice(0, 10) >= weekStart
    )
    .map((t) => ({ id: t.id, name: t.name, masteryLevel: t.masteryLevel }));

  const untouched14Days = allTopics
    .filter((t) => {
      if (!t.lastPracticedAt) return false;
      return daysBetween(t.lastPracticedAt.slice(0, 10), today) >= 14;
    })
    .map((t) => ({ id: t.id, name: t.name }));

  const stats: WeeklyStatsDTO = {
    weekStart: calendarWeekStart,
    activeDays,
    itemsCompleted,
    cardsReviewed,
    masteryUpdatedTopics,
    untouched14Days,
  };

  const pastReviews: WeeklyReviewDTO[] = db
    .select()
    .from(weeklyReviews)
    .orderBy(desc(weeklyReviews.weekStart), desc(weeklyReviews.id))
    .all();

  return <WeeklyReviewClient stats={stats} pastReviews={pastReviews} />;
}
