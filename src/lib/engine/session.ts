import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  cards,
  revisionSchedules,
  roadmapItems,
  sessions,
  settings,
  topics,
  weeklyReviews,
  type RoadmapItemType,
  type RoadmapStatus,
} from "@/db/schema";
import { todayStr } from "@/lib/date";
import { asc, desc, eq, lte } from "drizzle-orm";
import { applyGentleDecay } from "./mastery";
import { checkAndApplyComebackMode } from "./comeback";
import type { DueItemRevision } from "@/components/ItemRevisionReviewer";

export interface SessionCardItem {
  id: number;
  topicId: number;
  topicName: string;
  question: string;
  answer: string;
  source: string;
}

export interface SessionRoadmapItem {
  id: number;
  topicId: number;
  topicName: string;
  title: string;
  resourceName: string | null;
  resourceUrl: string | null;
  type: RoadmapItemType;
  status: RoadmapStatus;
  estimatedMinutes: number | null;
  notes: string | null;
  stoppedAt: string | null;
  deferredDate: string | null;
}

export interface TodaySessionPlan {
  today: string;
  hasRoadmap: boolean;
  hasActiveTopics: boolean;
  isComebackMode: boolean;
  isPaused: boolean;
  pauseEndDate: string | null;
  todayCompletedTier: "none" | "floor" | "standard" | "stretch";
  completedActiveTopic: { id: number; name: string } | null;
  suggestedNextTopic: { id: number; name: string } | null;
  dailyMinutesAvailable: number;
  plannedFirstItem: SessionRoadmapItem | null;
  allPendingItems: SessionRoadmapItem[];
  letterToSelf: string | null;
  lastWeekFocus: string | null;
  isSunday: boolean;
  targetApplyDate: string | null;
  targetReadyDate: string | null;
  floor: {
    revisions: DueItemRevision[];
    cards: SessionCardItem[];
    items: SessionRoadmapItem[];
    estimatedMinutes: string;
  };
  standard: {
    revisions: DueItemRevision[];
    cards: SessionCardItem[];
    items: SessionRoadmapItem[];
    estimatedMinutes: string;
  };
  stretch: {
    revisions: DueItemRevision[];
    cards: SessionCardItem[];
    items: SessionRoadmapItem[];
    projectItem: SessionRoadmapItem | null;
    estimatedMinutes: string;
  };
}

export function generateTodaySession(
  today: string = todayStr()
): TodaySessionPlan {
  ensureTablesExist();

  const settingsRow = db.select().from(settings).limit(1).get();
  const isPaused = Boolean(
    settingsRow?.pauseStartDate &&
      settingsRow?.pauseEndDate &&
      today >= settingsRow.pauseStartDate &&
      today <= settingsRow.pauseEndDate
  );

  // Only decay or trigger comeback when NOT paused
  if (!isPaused) {
    applyGentleDecay(today);
  }
  const { isComebackMode } = isPaused
    ? { isComebackMode: false }
    : checkAndApplyComebackMode(today);

  const allTopics = db
    .select()
    .from(topics)
    .orderBy(asc(topics.orderIndex), asc(topics.id))
    .all();
  const topicInfoMap = new Map(
    allTopics.map((t, idx) => [
      t.id,
      { name: t.name, order: idx, mastery: t.masteryLevel, isActive: t.isActive },
    ])
  );

  const allRoadmapItems = db
    .select()
    .from(roadmapItems)
    .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
    .all();

  const hasRoadmap = allTopics.length > 0 || allRoadmapItems.length > 0;
  const activeTopics = allTopics.filter((t) => t.isActive);
  const hasActiveTopics = activeTopics.length > 0;

  const todaySessions = db
    .select()
    .from(sessions)
    .where(eq(sessions.date, today))
    .all();

  const tierRank = { none: 0, floor: 1, standard: 2, stretch: 3 } as const;
  let todayCompletedTier: "none" | "floor" | "standard" | "stretch" = "none";
  for (const s of todaySessions) {
    if (tierRank[s.tierCompleted] > tierRank[todayCompletedTier]) {
      todayCompletedTier = s.tierCompleted;
    }
  }

  // Due item revisions (empty when paused)
  const itemById = new Map(allRoadmapItems.map((i) => [i.id, i]));
  const dueRevsRaw = isPaused
    ? []
    : db
        .select()
        .from(revisionSchedules)
        .where(lte(revisionSchedules.dueDate, today))
        .orderBy(asc(revisionSchedules.dueDate), asc(revisionSchedules.id))
        .all();

  const dueRevisions: DueItemRevision[] = dueRevsRaw
    .map((r) => {
      const it = itemById.get(r.itemId);
      if (!it) return null;
      return {
        scheduleId: r.id,
        itemId: it.id,
        topicId: it.topicId,
        topicName: topicInfoMap.get(it.topicId)?.name ?? "Topic",
        title: it.title,
        resourceName: it.resourceName,
        resourceUrl: it.resourceUrl,
        stage: r.stage,
      };
    })
    .filter((x): x is DueItemRevision => x !== null);

  // Due user-owned cards (empty when paused)
  const dueCardsRaw = isPaused
    ? []
    : db
        .select()
        .from(cards)
        .where(lte(cards.dueDate, today))
        .orderBy(asc(cards.dueDate), asc(cards.id))
        .all();

  const dueCards: SessionCardItem[] = dueCardsRaw.map((c) => ({
    id: c.id,
    topicId: c.topicId,
    topicName: topicInfoMap.get(c.topicId)?.name ?? "General",
    question: c.question,
    answer: c.answer,
    source: c.source,
  }));

  const toSessionItem = (
    it: typeof roadmapItems.$inferSelect
  ): SessionRoadmapItem => ({
    id: it.id,
    topicId: it.topicId,
    topicName: topicInfoMap.get(it.topicId)?.name ?? "Topic",
    title: it.title,
    resourceName: it.resourceName,
    resourceUrl: it.resourceUrl,
    type: it.type,
    status: it.status,
    estimatedMinutes: it.estimatedMinutes,
    notes: it.notes,
    stoppedAt: it.stoppedAt,
    deferredDate: it.deferredDate,
  });

  // Sort items within a topic: non-deferred first, in_progress first, then orderIndex
  function sortTopicPending(list: (typeof roadmapItems.$inferSelect)[]) {
    return [...list].sort((a, b) => {
      const aDef = a.deferredDate === today ? 1 : 0;
      const bDef = b.deferredDate === today ? 1 : 0;
      if (aDef !== bDef) return aDef - bDef;
      if (a.status === "in_progress" && b.status !== "in_progress") return -1;
      if (a.status !== "in_progress" && b.status === "in_progress") return 1;
      return a.orderIndex - b.orderIndex;
    });
  }

  // Check if any active topic has all items completed (for gentle suggestion)
  let completedActiveTopic: { id: number; name: string } | null = null;
  let suggestedNextTopic: { id: number; name: string } | null = null;

  for (const t of activeTopics) {
    const tItems = allRoadmapItems.filter((i) => i.topicId === t.id);
    if (tItems.length > 0 && tItems.every((i) => i.status === "done")) {
      completedActiveTopic = { id: t.id, name: t.name };
      const nextInactive = allTopics.find((cand) => {
        if (cand.isActive) return false;
        const cItems = allRoadmapItems.filter((i) => i.topicId === cand.id);
        return cItems.some((i) => i.status !== "done");
      });
      if (nextInactive) {
        suggestedNextTopic = { id: nextInactive.id, name: nextInactive.name };
      }
      break;
    }
  }

  // Pool of topics to pull Today items from
  const sourceTopics = hasActiveTopics ? activeTopics : allTopics;

  // Standard: next undone item from EACH active topic (or up to 2 if falling back to all topics)
  const standardItems: SessionRoadmapItem[] = [];
  for (const t of sourceTopics) {
    const pending = sortTopicPending(
      allRoadmapItems.filter((i) => i.topicId === t.id && i.status !== "done")
    );
    if (pending[0]) {
      standardItems.push(toSessionItem(pending[0]));
    }
    if (!hasActiveTopics && standardItems.length >= 2) break;
  }

  // All pending from active topics (for Floor smallest & Stretch lowest-mastery extra)
  const allSourcePending = sourceTopics.flatMap((t) =>
    sortTopicPending(
      allRoadmapItems.filter((i) => i.topicId === t.id && i.status !== "done")
    ).map(toSessionItem)
  );

  // Floor: 1 due revision (or up to 3 cards) + smallest next item from any active topic
  const floorRevisions = dueRevisions.slice(0, 1);
  const floorCards = floorRevisions.length === 0 ? dueCards.slice(0, 3) : [];
  const nonDeferredPool = allSourcePending.filter(
    (i) => i.deferredDate !== today
  );
  const floorPool = nonDeferredPool.length > 0 ? nonDeferredPool : allSourcePending;
  const smallestPending =
    floorPool.length > 0
      ? [...floorPool].sort(
          (a, b) => (a.estimatedMinutes ?? 25) - (b.estimatedMinutes ?? 25)
        )[0]
      : null;
  const floorItems = smallestPending ? [smallestPending] : [];

  // Stretch: Standard + 1 extra item from the active topic with lowest mastery
  const standardIds = new Set(standardItems.map((i) => i.id));
  const topicsByLowestMastery = [...sourceTopics].sort(
    (a, b) => a.masteryLevel - b.masteryLevel
  );
  let stretchExtra: SessionRoadmapItem | null = null;
  for (const t of topicsByLowestMastery) {
    const cand = sortTopicPending(
      allRoadmapItems.filter(
        (i) =>
          i.topicId === t.id &&
          i.status !== "done" &&
          !standardIds.has(i.id)
      )
    )[0];
    if (cand) {
      stretchExtra = toSessionItem(cand);
      break;
    }
  }

  const projectCandidate =
    allSourcePending.find(
      (it) => it.type === "project" && !standardIds.has(it.id)
    ) ?? null;

  const stretchItems =
    stretchExtra && (!projectCandidate || stretchExtra.id !== projectCandidate.id)
      ? [...standardItems, stretchExtra]
      : standardItems;

  const plannedFirstItem =
    !isPaused &&
    !isComebackMode &&
    settingsRow?.plannedFirstDate === today &&
    settingsRow?.plannedFirstItemId
      ? (() => {
          const found = itemById.get(settingsRow.plannedFirstItemId);
          return found && found.status !== "done"
            ? toSessionItem(found)
            : null;
        })()
      : null;

  const latestReview = db
    .select()
    .from(weeklyReviews)
    .orderBy(desc(weeklyReviews.weekStart), desc(weeklyReviews.id))
    .limit(1)
    .get();

  const [ty, tm, td] = today.split("-").map(Number);
  const isSunday = new Date(ty, tm - 1, td).getDay() === 0;

  return {
    today,
    hasRoadmap,
    hasActiveTopics,
    isComebackMode,
    isPaused,
    pauseEndDate: settingsRow?.pauseEndDate ?? null,
    todayCompletedTier,
    completedActiveTopic,
    suggestedNextTopic,
    dailyMinutesAvailable: settingsRow?.dailyMinutesAvailable ?? 60,
    plannedFirstItem,
    allPendingItems: allSourcePending,
    letterToSelf: settingsRow?.letterToSelf ?? null,
    lastWeekFocus: latestReview?.focus?.trim() || null,
    isSunday,
    targetApplyDate: settingsRow?.targetApplyDate ?? null,
    targetReadyDate: settingsRow?.targetReadyDate ?? null,
    floor: {
      revisions: floorRevisions,
      cards: floorCards,
      items: floorItems,
      estimatedMinutes: "15–20 min",
    },
    standard: {
      revisions: dueRevisions.slice(0, 12),
      cards: dueCards.slice(0, 10),
      items: standardItems,
      estimatedMinutes: "45–60 min",
    },
    stretch: {
      revisions: dueRevisions.slice(0, 12),
      cards: dueCards.slice(0, 10),
      items: stretchItems,
      projectItem: projectCandidate,
      estimatedMinutes: "75–90 min",
    },
  };
}
