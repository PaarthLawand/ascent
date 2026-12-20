import { NextResponse } from "next/server";
import { db } from "@/db";
import { cards } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cardId = Number(id);
  if (!Number.isFinite(cardId)) {
    return NextResponse.json({ error: "Invalid card id" }, { status: 400 });
  }
  const body = await request.json();
  const updates: Partial<typeof cards.$inferInsert> = {};
  if (typeof body?.question === "string" && body.question.trim()) {
    updates.question = body.question.trim();
  }
  if (typeof body?.answer === "string" && body.answer.trim()) {
    updates.answer = body.answer.trim();
  }
  const updated = db
    .update(cards)
    .set(updates)
    .where(eq(cards.id, cardId))
    .returning()
    .get();
  return NextResponse.json({ ok: true, card: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cardId = Number(id);
  if (!Number.isFinite(cardId)) {
    return NextResponse.json({ error: "Invalid card id" }, { status: 400 });
  }
  const deleted = db
    .delete(cards)
    .where(eq(cards.id, cardId))
    .returning()
    .get();
  return NextResponse.json({ ok: true, deleted });
}
