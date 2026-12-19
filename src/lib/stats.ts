import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  CATEGORIES,
  cards,
  gapEntries,
  logEntries,
  problemLogs,
  revisionSchedules,
  roadmapItems,
  sessions,
  topics,
  type Category,
} from "@/db/schema";
import { addDays, todayStr } from "@/lib/date";
import { asc, desc, gte, ne } from "drizzle-orm";

export function getActiveDaysLast30(today: string = todayStr()): number {
  ensureTablesExist();
  const thirtyDaysAgo = addDays(today, -29);

  const sessionRows = db
    .select({ date: sessions.date, tierCompleted: sessions.tierCompleted })
    .from(sessions)
    .where(gte(sessions.date, thirtyDaysAgo))
    .all();

  const logRows = db
    .select({ date: logEntries.date })
    .from(logEntries)
    .where(gte(logEntries.date, thirtyDaysAgo))
    .all();

  const uniqueDates = new Set<string>([
    ...sessionRows
      .filter((r) => r.tierCompleted !== "none")
      .map((r) => r.date),
    ...logRows.map((r) => r.date),
  ]);

  return uniqueDates.size;
}

export interface CategoryReadiness {
  category: Category;
  readinessPct: number;
  topicCount: number;
  solidCount: number;
  itemsDone: number;
  itemsTotal: number;
}

export interface TopicReadinessItem {
  id: number;
  name: string;
  category: Category;
  masteryLevel: number;
  weight: number;
  itemsDone: number;
  itemsTotal: number;
  topicPct: number;
}

export function getReadinessSummary() {
  ensureTablesExist();
  const allTopics = db
    .select()
    .from(topics)
    .orderBy(asc(topics.orderIndex), asc(topics.id))
    .all();
  const allItems = db.select().from(roadmapItems).all();
  const allRevs = db.select().from(revisionSchedules).all();

  const revByItemId = new Map(allRevs.map((r) => [r.itemId, r]));

  const topicReadinessList: TopicReadinessItem[] = allTopics.map((t) => {
    const tItems = allItems.filter((i) => i.topicId === t.id);
    const itemsTotal = tItems.length;
    const itemsDone = tItems.filter((i) => i.status === "done").length;

    let itemWeightedSum = 0;
    for (const it of tItems) {
      if (it.status !== "done") continue;
      const rev = revByItemId.get(it.id);
      if (!rev || rev.result === null) {
        itemWeightedSum += 0.5; // done, awaiting first recall check
      } else if (rev.result === "got_it") {
        itemWeightedSum += 1.0;
      } else if (rev.result === "almost") {
        itemWeightedSum += 0.7;
      } else {
        itemWeightedSum += 0.3;
      }
    }

    const itemPct = itemsTotal > 0 ? itemWeightedSum / itemsTotal : 0;
    const masteryPct = t.masteryLevel / 4;
    const combined =
      itemsTotal > 0 ? itemPct * 0.6 + masteryPct * 0.4 : masteryPct;

    return {
      id: t.id,
      name: t.name,
      category: t.category,
      masteryLevel: t.masteryLevel,
      weight: t.weight,
      itemsDone,
      itemsTotal,
      topicPct: Math.round(combined * 100),
    };
  });

  let weightedScore = 0;
  let totalWeight = 0;

  const categories: CategoryReadiness[] = CATEGORIES.map((cat) => {
    const catTopics = topicReadinessList.filter((t) => t.category === cat);
    let catWeighted = 0;
    let catWeight = 0;
    let solidCount = 0;
    let itemsDone = 0;
    let itemsTotal = 0;

    for (const t of catTopics) {
      const w = t.weight || 1;
      catWeighted += (t.topicPct / 100) * w;
      catWeight += w;
      weightedScore += (t.topicPct / 100) * w;
      totalWeight += w;
      if (t.masteryLevel >= 3) solidCount += 1;
      itemsDone += t.itemsDone;
      itemsTotal += t.itemsTotal;
    }

    return {
      category: cat,
      readinessPct:
        catWeight > 0 ? Math.round((catWeighted / catWeight) * 100) : 0,
      topicCount: catTopics.length,
      solidCount,
      itemsDone,
      itemsTotal,
    };
  });

  const overallPct =
    totalWeight > 0 ? Math.round((weightedScore / totalWeight) * 100) : 0;

  return {
    overallPct,
    categories,
    topics: topicReadinessList,
  };
}

export interface WinItem {
  id: string;
  date: string;
  kind: "session" | "log" | "problem" | "gap_closed" | "mastery";
  title: string;
  detail: string;
}

export function getProofWallData(today: string = todayStr()) {
  ensureTablesExist();
  const allProblems = db
    .select()
    .from(problemLogs)
    .orderBy(desc(problemLogs.date), desc(problemLogs.id))
    .all();
  const allCards = db.select().from(cards).all();
  const allTopics = db.select().from(topics).all();
  const allItems = db.select().from(roadmapItems).all();
  const allGaps = db
    .select()
    .from(gapEntries)
    .orderBy(desc(gapEntries.createdAt))
    .all();
  const allSessions = db
    .select()
    .from(sessions)
    .where(ne(sessions.tierCompleted, "none"))
    .orderBy(desc(sessions.date), desc(sessions.id))
    .all();
  const recentLogs = db
    .select()
    .from(logEntries)
    .orderBy(desc(logEntries.date), desc(logEntries.id))
    .limit(15)
    .all();

  const cardById = new Map(allCards.map((c) => [c.id, c]));
  const topicById = new Map(allTopics.map((t) => [t.id, t]));
  const itemById = new Map(allItems.map((i) => [i.id, i]));

  const problemsSolved = allProblems.filter((p) => p.solved).length;
  const cardsMastered = allCards.filter((c) => c.intervalDays >= 7).length;
  const topicsSolid = allTopics.filter((t) => t.masteryLevel >= 3).length;
  const gapsClosed = allGaps.filter((g) => {
    if (!g.linkedCardId) return false;
    const c = cardById.get(g.linkedCardId);
    return c ? c.intervalDays >= 7 || c.timesCorrect >= 2 : false;
  }).length;
  const activeDaysLast30 = getActiveDaysLast30(today);

  const wins: WinItem[] = [];

  for (const l of recentLogs) {
    const itemTitle = l.roadmapItemId
      ? itemById.get(l.roadmapItemId)?.title
      : null;
    const title = itemTitle || l.customTitle || "Study session";
    const tName = l.topicId ? topicById.get(l.topicId)?.name : null;
    wins.push({
      id: `log-${l.id}`,
      date: l.date,
      kind: "log",
      title: `${l.activity.charAt(0).toUpperCase() + l.activity.slice(1)}: ${title}`,
      detail: `${l.minutes} min${tName ? ` · ${tName}` : ""}${l.note ? ` · ${l.note}` : ""}`,
    });
  }

  for (const s of allSessions.slice(0, 15)) {
    const tierLabel =
      s.tierCompleted.charAt(0).toUpperCase() + s.tierCompleted.slice(1);
    wins.push({
      id: `session-${s.id}`,
      date: s.date,
      kind: "session",
      title: `Completed ${tierLabel} session`,
      detail:
        s.minutesSpent > 0
          ? `${s.minutesSpent} min${s.note ? ` · ${s.note}` : ""}`
          : s.note || "Showed up and kept momentum",
    });
  }

  for (const p of allProblems.filter((x) => x.solved).slice(0, 15)) {
    const tName = topicById.get(p.topicId)?.name ?? "DSA";
    wins.push({
      id: `prob-${p.id}`,
      date: p.date,
      kind: "problem",
      title: `Solved ${p.title} (${p.difficulty})`,
      detail: `${tName} · ${p.neededHint ? "with hint" : "no hints"}`,
    });
  }

  for (const t of allTopics.filter(
    (x) => x.masteryLevel >= 3 && x.lastPracticedAt
  )) {
    wins.push({
      id: `topic-${t.id}`,
      date: t.lastPracticedAt!.slice(0, 10),
      kind: "mastery",
      title: `${t.name} reached Level ${t.masteryLevel}`,
      detail: t.masteryLevel === 4 ? "Interview-ready" : "Solid recall",
    });
  }

  wins.sort((a, b) => b.date.localeCompare(a.date));

  return {
    totals: {
      problemsSolved,
      cardsMastered,
      topicsSolid,
      gapsClosed,
      activeDaysLast30,
    },
    timeline: wins.slice(0, 20),
  };
}
