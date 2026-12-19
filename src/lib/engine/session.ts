import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  cards,
  revisionSchedules,
  roadmapItems,
  sessions,
  topics,
  type RoadmapItemType,
  type RoadmapStatus,
} from "@/db/schema";
import { todayStr } from "@/lib/date";
import { asc, eq, lte, ne } from "drizzle-orm";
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
}

export interface TodaySessionPlan {
  today: string;
  hasRoadmap: boolean;
  isComebackMode: boolean;
  todayCompletedTier: "none" | "floor" | "standard" | "stretch";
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
  applyGentleDecay(today);
  const { isComebackMode } = checkAndApplyComebackMode(today);

  const allTopics = db
    .select()
    .from(topics)
    .orderBy(asc(topics.orderIndex), asc(topics.id))
    .all();
  const topicInfoMap = new Map(
    allTopics.map((t, idx) => [t.id, { name: t.name, order: idx }])
  );

  const allRoadmapItems = db
    .select()
    .from(roadmapItems)
    .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
    .all();

  const hasRoadmap = allTopics.length > 0 || allRoadmapItems.length > 0;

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

  // Due item revisions
  const itemById = new Map(allRoadmapItems.map((i) => [i.id, i]));
  const dueRevsRaw = db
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

  // Due user-owned cards
  const dueCardsRaw = db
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

  // Pending roadmap items ordered by: in_progress first, then topic order, then item order
  const pendingItemsRaw = allRoadmapItems.filter((i) => i.status !== "done");
  const orderedPending = [...pendingItemsRaw]
    .sort((a, b) => {
      if (a.status === "in_progress" && b.status !== "in_progress") return -1;
      if (a.status !== "in_progress" && b.status === "in_progress") return 1;
      const tA = topicInfoMap.get(a.topicId)?.order ?? 999;
      const tB = topicInfoMap.get(b.topicId)?.order ?? 999;
      if (tA !== tB) return tA - tB;
      return a.orderIndex - b.orderIndex;
    })
    .map(
      (it): SessionRoadmapItem => ({
        id: it.id,
        topicId: it.topicId,
        topicName: topicInfoMap.get(it.topicId)?.name ?? "Topic",
        title: it.title,
        resourceName: it.resourceName,
        resourceUrl: it.resourceUrl,
        type: it.type,
        status: it.status,
        estimatedMinutes: it.estimatedMinutes,
      })
    );

  // Floor: 1 due revision (or up to 3 cards if no item revision due) + smallest next roadmap item
  const floorRevisions = dueRevisions.slice(0, 1);
  const floorCards =
    floorRevisions.length === 0 ? dueCards.slice(0, 3) : [];

  const smallestPending =
    orderedPending.length > 0
      ? [...orderedPending].sort((a, b) => {
          const minA = a.estimatedMinutes ?? 25;
          const minB = b.estimatedMinutes ?? 25;
          if (minA !== minB) return minA - minB;
          return 0;
        })[0]
      : null;

  const floorItems = smallestPending ? [smallestPending] : [];

  // Standard: all due revisions (cap 12) + due cards (cap 10) + next 1-2 roadmap items in order
  const standardRevisions = dueRevisions.slice(0, 12);
  const standardCards = dueCards.slice(0, 10);
  const standardItems = orderedPending.slice(0, 2);

  // Stretch: Standard + 1 more item or a project block
  const projectCandidate =
    orderedPending.find(
      (it) =>
        it.type === "project" && !standardItems.some((s) => s.id === it.id)
    ) ?? null;

  const extraItem = !projectCandidate ? orderedPending[2] ?? null : null;
  const stretchItems = extraItem
    ? [...standardItems, extraItem]
    : standardItems;

  return {
    today,
    hasRoadmap,
    isComebackMode,
    todayCompletedTier,
    floor: {
      revisions: floorRevisions,
      cards: floorCards,
      items: floorItems,
      estimatedMinutes: "15–20 min",
    },
    standard: {
      revisions: standardRevisions,
      cards: standardCards,
      items: standardItems,
      estimatedMinutes: "45–60 min",
    },
    stretch: {
      revisions: standardRevisions,
      cards: standardCards,
      items: stretchItems,
      projectItem: projectCandidate,
      estimatedMinutes: "75–90 min",
    },
  };
}
