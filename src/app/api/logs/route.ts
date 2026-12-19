import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  logEntries,
  roadmapItems,
  topics,
  type LogActivity,
} from "@/db/schema";
import { todayStr } from "@/lib/date";
import { asc, desc, eq, ne } from "drizzle-orm";

export async function GET() {
  ensureTablesExist();

  const allTopics = db
    .select()
    .from(topics)
    .orderBy(asc(topics.orderIndex), asc(topics.id))
    .all();
  const topicOrderMap = new Map(
    allTopics.map((t, idx) => [t.id, { name: t.name, order: idx }])
  );

  const activeItems = db
    .select()
    .from(roadmapItems)
    .where(ne(roadmapItems.status, "done"))
    .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
    .all();

  const sortedItems = [...activeItems].sort((a, b) => {
    // in_progress first, then by topic order, then item order
    if (a.status === "in_progress" && b.status !== "in_progress") return -1;
    if (a.status !== "in_progress" && b.status === "in_progress") return 1;
    const tA = topicOrderMap.get(a.topicId)?.order ?? 999;
    const tB = topicOrderMap.get(b.topicId)?.order ?? 999;
    if (tA !== tB) return tA - tB;
    return a.orderIndex - b.orderIndex;
  });

  const itemChoices = sortedItems.map((it) => ({
    id: it.id,
    topicId: it.topicId,
    topicName: topicOrderMap.get(it.topicId)?.name ?? "Topic",
    title: it.title,
    type: it.type,
    status: it.status,
  }));

  const recentLogs = db
    .select()
    .from(logEntries)
    .orderBy(desc(logEntries.createdAt), desc(logEntries.id))
    .limit(10)
    .all();

  return NextResponse.json({
    nextUp: itemChoices.slice(0, 4),
    items: itemChoices,
    topics: allTopics.map((t) => ({ id: t.id, name: t.name })),
    recentLogs,
  });
}

export async function POST(request: Request) {
  ensureTablesExist();
  const body = await request.json();

  const roadmapItemId = body?.roadmapItemId
    ? Number(body.roadmapItemId)
    : null;
  const customTitle = body?.customTitle
    ? String(body.customTitle).trim()
    : null;
  let topicId = body?.topicId ? Number(body.topicId) : null;
  const activity = (body?.activity ?? "learned") as LogActivity;
  const minutes = Math.max(1, Number(body?.minutes ?? 15) || 15);
  const note = body?.note ? String(body.note).trim() : null;

  if (!roadmapItemId && !customTitle) {
    return NextResponse.json(
      { error: "Pick a roadmap item or enter what you worked on." },
      { status: 400 }
    );
  }

  if (roadmapItemId && !topicId) {
    const item = db
      .select({ topicId: roadmapItems.topicId })
      .from(roadmapItems)
      .where(eq(roadmapItems.id, roadmapItemId))
      .get();
    topicId = item?.topicId ?? null;
  }

  const inserted = db
    .insert(logEntries)
    .values({
      date: todayStr(),
      roadmapItemId,
      customTitle,
      topicId,
      activity: ["learned", "revised", "practiced", "built"].includes(activity)
        ? activity
        : "learned",
      minutes,
      note,
      createdAt: new Date().toISOString(),
    })
    .returning()
    .get();

  return NextResponse.json({ ok: true, log: inserted });
}
