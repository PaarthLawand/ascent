import { NextResponse } from "next/server";
import { db } from "@/db";
import { topics, type Category } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const topicId = Number(id);
  if (!Number.isFinite(topicId)) {
    return NextResponse.json({ error: "Invalid topic id" }, { status: 400 });
  }

  const body = await request.json();
  const current = db.select().from(topics).where(eq(topics.id, topicId)).get();
  if (!current) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  const updates: Partial<{
    name: string;
    category: Category;
    parentTopicId: number | null;
    weight: number;
    isActive: boolean;
    prerequisiteIds: string | null;
  }> = {};

  if (Array.isArray(body?.prerequisiteIds)) {
    updates.prerequisiteIds = JSON.stringify(
      body.prerequisiteIds.map((n: unknown) => Number(n)).filter(Number.isFinite)
    );
  }

  if (typeof body?.name === "string" && body.name.trim()) {
    updates.name = body.name.trim();
  }
  if (typeof body?.category === "string") {
    updates.category = body.category as Category;
  }
  if (body?.parentTopicId !== undefined) {
    updates.parentTopicId = body.parentTopicId
      ? Number(body.parentTopicId)
      : null;
  }
  if (typeof body?.weight === "number") {
    updates.weight = Math.max(1, Math.min(5, body.weight));
  }
  if (typeof body?.isActive === "boolean") {
    if (body.isActive && !current.isActive) {
      const activeCount = db
        .select({ id: topics.id })
        .from(topics)
        .where(eq(topics.isActive, true))
        .all().length;
      if (activeCount >= 3) {
        return NextResponse.json(
          {
            error:
              "You already have 3 active topics. Pause one first before activating another.",
          },
          { status: 409 }
        );
      }
    }
    updates.isActive = body.isActive;
  }

  const updated = db
    .update(topics)
    .set(updates)
    .where(eq(topics.id, topicId))
    .returning()
    .get();

  return NextResponse.json({ ok: true, topic: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const topicId = Number(id);
  if (!Number.isFinite(topicId)) {
    return NextResponse.json({ error: "Invalid topic id" }, { status: 400 });
  }

  db.update(topics)
    .set({ parentTopicId: null })
    .where(eq(topics.parentTopicId, topicId))
    .run();

  db.delete(topics).where(eq(topics.id, topicId)).run();
  return NextResponse.json({ ok: true });
}
