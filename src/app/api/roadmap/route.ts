import { NextResponse } from "next/server";
import { db, sqlite } from "@/db";
import { applyStarterTemplate, ensureTablesExist } from "@/db/seed";
import {
  roadmapItems,
  topics,
  type Category,
  type RoadmapItemType,
} from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import type { ParsedRoadmapTopic } from "@/lib/roadmapParser";

export async function GET() {
  ensureTablesExist();
  const allTopics = db
    .select()
    .from(topics)
    .orderBy(asc(topics.orderIndex), asc(topics.id))
    .all();

  const allItems = db
    .select()
    .from(roadmapItems)
    .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
    .all();

  return NextResponse.json({ topics: allTopics, items: allItems });
}

export async function POST(request: Request) {
  ensureTablesExist();
  const body = await request.json();
  const action = body?.action as string;

  if (action === "apply_template") {
    applyStarterTemplate();
    return NextResponse.json({ ok: true });
  }

  if (action === "reset_roadmap") {
    const tx = sqlite.transaction(() => {
      db.delete(roadmapItems).run();
      db.delete(topics).run();
    });
    tx();
    return NextResponse.json({ ok: true });
  }

  if (action === "create_topic") {
    const name = String(body?.name ?? "").trim();
    const category = (body?.category ?? "DSA") as Category;
    const parentTopicId = body?.parentTopicId
      ? Number(body.parentTopicId)
      : null;
    const weight = Math.max(1, Math.min(5, Number(body?.weight ?? 3)));

    if (!name) {
      return NextResponse.json(
        { error: "Topic name is required" },
        { status: 400 }
      );
    }

    const existingCount = db.select({ id: topics.id }).from(topics).all().length;
    const inserted = db
      .insert(topics)
      .values({
        name,
        category,
        parentTopicId,
        orderIndex: existingCount,
        masteryLevel: 0,
        weight,
      })
      .returning()
      .get();

    return NextResponse.json({ ok: true, topic: inserted });
  }

  if (action === "create_item") {
    const topicId = Number(body?.topicId);
    const title = String(body?.title ?? "").trim();
    const resourceName = body?.resourceName
      ? String(body.resourceName).trim()
      : null;
    const resourceUrl = body?.resourceUrl
      ? String(body.resourceUrl).trim()
      : null;
    const type = (body?.type ?? "learn") as RoadmapItemType;
    const estimatedMinutes = body?.estimatedMinutes
      ? Math.max(1, Number(body.estimatedMinutes))
      : null;
    const insertAtIndex =
      typeof body?.insertAtIndex === "number" ? body.insertAtIndex : null;

    if (!Number.isFinite(topicId) || !title) {
      return NextResponse.json(
        { error: "Topic and item title are required" },
        { status: 400 }
      );
    }

    const existingItems = db
      .select()
      .from(roadmapItems)
      .where(eq(roadmapItems.topicId, topicId))
      .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
      .all();

    let orderIndex = existingItems.length;
    if (
      insertAtIndex !== null &&
      insertAtIndex >= 0 &&
      insertAtIndex < existingItems.length
    ) {
      orderIndex = insertAtIndex;
      for (let i = insertAtIndex; i < existingItems.length; i++) {
        db.update(roadmapItems)
          .set({ orderIndex: i + 1 })
          .where(eq(roadmapItems.id, existingItems[i].id))
          .run();
      }
    }

    const inserted = db
      .insert(roadmapItems)
      .values({
        topicId,
        title,
        resourceName,
        resourceUrl,
        type,
        orderIndex,
        status: "todo",
        estimatedMinutes,
      })
      .returning()
      .get();

    return NextResponse.json({ ok: true, item: inserted });
  }

  if (action === "reorder_topics") {
    const orderedIds = Array.isArray(body?.orderedIds)
      ? (body.orderedIds as number[])
      : [];
    const tx = sqlite.transaction(() => {
      orderedIds.forEach((id, idx) => {
        db.update(topics)
          .set({ orderIndex: idx })
          .where(eq(topics.id, Number(id)))
          .run();
      });
    });
    tx();
    return NextResponse.json({ ok: true });
  }

  if (action === "reorder_items") {
    const orderedIds = Array.isArray(body?.orderedIds)
      ? (body.orderedIds as number[])
      : [];
    const tx = sqlite.transaction(() => {
      orderedIds.forEach((id, idx) => {
        db.update(roadmapItems)
          .set({ orderIndex: idx })
          .where(eq(roadmapItems.id, Number(id)))
          .run();
      });
    });
    tx();
    return NextResponse.json({ ok: true });
  }

  if (action === "bulk_import") {
    const parsed = Array.isArray(body?.topics)
      ? (body.topics as ParsedRoadmapTopic[])
      : [];
    if (parsed.length === 0) {
      return NextResponse.json(
        { error: "Nothing to import" },
        { status: 400 }
      );
    }

    const tx = sqlite.transaction(() => {
      const existingTopics = db.select().from(topics).all();
      const byName = new Map(
        existingTopics.map((t) => [t.name.toLowerCase(), t])
      );
      let nextTopicOrder = existingTopics.length;

      for (const pTopic of parsed) {
        const key = pTopic.name.trim().toLowerCase();
        let topicRow = byName.get(key);
        if (!topicRow) {
          topicRow = db
            .insert(topics)
            .values({
              name: pTopic.name.trim(),
              category: pTopic.category || "DSA",
              orderIndex: nextTopicOrder++,
              masteryLevel: 0,
              weight: 3,
            })
            .returning()
            .get();
          byName.set(key, topicRow);
        }

        const existingItems = db
          .select({ id: roadmapItems.id })
          .from(roadmapItems)
          .where(eq(roadmapItems.topicId, topicRow.id))
          .all();
        let nextItemOrder = existingItems.length;

        for (const item of pTopic.items) {
          if (!item.title.trim()) continue;
          db.insert(roadmapItems)
            .values({
              topicId: topicRow.id,
              title: item.title.trim(),
              resourceName: item.resourceName,
              type: item.type || "learn",
              orderIndex: nextItemOrder++,
              status: "todo",
              estimatedMinutes: item.estimatedMinutes,
            })
            .run();
        }
      }
    });
    tx();

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
