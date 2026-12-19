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
  const updates: Partial<{
    name: string;
    category: Category;
    parentTopicId: number | null;
    weight: number;
  }> = {};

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

  // Un-nest any child topics before deleting
  db.update(topics)
    .set({ parentTopicId: null })
    .where(eq(topics.parentTopicId, topicId))
    .run();

  db.delete(topics).where(eq(topics.id, topicId)).run();
  return NextResponse.json({ ok: true });
}
