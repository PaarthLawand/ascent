import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  revisionSchedules,
  roadmapItems,
  type RoadmapItemType,
  type RoadmapStatus,
} from "@/db/schema";
import { addDays, todayStr } from "@/lib/date";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isFinite(itemId)) {
    return NextResponse.json({ error: "Invalid item id" }, { status: 400 });
  }

  const existing = db
    .select()
    .from(roadmapItems)
    .where(eq(roadmapItems.id, itemId))
    .get();
  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const body = await request.json();
  const updates: Partial<typeof roadmapItems.$inferInsert> = {};

  if (typeof body?.title === "string" && body.title.trim()) {
    updates.title = body.title.trim();
  }
  if (body?.resourceName !== undefined) {
    updates.resourceName = body.resourceName
      ? String(body.resourceName).trim()
      : null;
  }
  if (body?.resourceUrl !== undefined) {
    updates.resourceUrl = body.resourceUrl
      ? String(body.resourceUrl).trim()
      : null;
  }
  if (typeof body?.type === "string") {
    updates.type = body.type as RoadmapItemType;
  }
  if (body?.estimatedMinutes !== undefined) {
    updates.estimatedMinutes = body.estimatedMinutes
      ? Math.max(1, Number(body.estimatedMinutes))
      : null;
  }
  if (body?.notes !== undefined) {
    updates.notes = body.notes ? String(body.notes) : null;
  }
  if (body?.stoppedAt !== undefined) {
    updates.stoppedAt = body.stoppedAt ? String(body.stoppedAt).trim() : null;
  }
  if (body?.deferredDate !== undefined) {
    updates.deferredDate = body.deferredDate ? String(body.deferredDate) : null;
  }

  if (body?.moveToLater) {
    const siblings = db
      .select()
      .from(roadmapItems)
      .where(eq(roadmapItems.topicId, existing.topicId))
      .all();
    const maxOrder = siblings.reduce(
      (max, s) => (s.orderIndex > max ? s.orderIndex : max),
      0
    );
    updates.orderIndex = maxOrder + 1;
  }

  const nextStatus = body?.status as RoadmapStatus | undefined;
  if (nextStatus && ["todo", "in_progress", "done"].includes(nextStatus)) {
    updates.status = nextStatus;
    if (nextStatus === "done" && existing.status !== "done") {
      updates.completedAt = new Date().toISOString();
    } else if (nextStatus !== "done") {
      updates.completedAt = null;
    }
  }

  const updated = db
    .update(roadmapItems)
    .set(updates)
    .where(eq(roadmapItems.id, itemId))
    .returning()
    .get();

  // Schedule item-level spaced revision at +1 day when marked done
  if (nextStatus === "done" && existing.status !== "done") {
    const existingSched = db
      .select()
      .from(revisionSchedules)
      .where(eq(revisionSchedules.itemId, itemId))
      .get();

    if (!existingSched) {
      db.insert(revisionSchedules)
        .values({
          itemId,
          dueDate: addDays(todayStr(), 1),
          stage: 0,
          result: null,
        })
        .run();
    }
  }

  return NextResponse.json({ ok: true, item: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isFinite(itemId)) {
    return NextResponse.json({ error: "Invalid item id" }, { status: 400 });
  }

  db.delete(roadmapItems).where(eq(roadmapItems.id, itemId)).run();
  return NextResponse.json({ ok: true });
}
