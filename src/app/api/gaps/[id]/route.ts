import { NextResponse } from "next/server";
import { db } from "@/db";
import { gapEntries } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const gapId = Number(id);
  if (!Number.isFinite(gapId)) {
    return NextResponse.json({ error: "Invalid gap id" }, { status: 400 });
  }
  const body = await request.json();
  const updates: Partial<typeof gapEntries.$inferInsert> = {};
  if (typeof body?.title === "string" && body.title.trim()) {
    updates.title = body.title.trim();
  }
  if (typeof body?.whatIGotWrong === "string") {
    updates.whatIGotWrong = body.whatIGotWrong.trim();
  }
  if (typeof body?.correctUnderstanding === "string") {
    updates.correctUnderstanding = body.correctUnderstanding.trim();
  }
  const updated = db
    .update(gapEntries)
    .set(updates)
    .where(eq(gapEntries.id, gapId))
    .returning()
    .get();
  return NextResponse.json({ ok: true, gap: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const gapId = Number(id);
  if (!Number.isFinite(gapId)) {
    return NextResponse.json({ error: "Invalid gap id" }, { status: 400 });
  }
  const deleted = db
    .delete(gapEntries)
    .where(eq(gapEntries.id, gapId))
    .returning()
    .get();
  return NextResponse.json({ ok: true, deleted });
}
