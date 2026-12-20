import { NextResponse } from "next/server";
import { db } from "@/db";
import { logEntries, type LogActivity } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const logId = Number(id);
  if (!Number.isFinite(logId)) {
    return NextResponse.json({ error: "Invalid log id" }, { status: 400 });
  }

  const body = await request.json();
  const updates: Partial<typeof logEntries.$inferInsert> = {};

  if (typeof body?.date === "string" && body.date.trim()) {
    updates.date = body.date.trim();
  }
  if (body?.customTitle !== undefined) {
    updates.customTitle = body.customTitle
      ? String(body.customTitle).trim()
      : null;
  }
  if (
    body?.activity &&
    ["learned", "revised", "practiced", "built"].includes(body.activity)
  ) {
    updates.activity = body.activity as LogActivity;
  }
  if (body?.minutes !== undefined) {
    updates.minutes = Math.max(1, Number(body.minutes) || 15);
  }
  if (body?.note !== undefined) {
    updates.note = body.note ? String(body.note).trim() : null;
  }

  const updated = db
    .update(logEntries)
    .set(updates)
    .where(eq(logEntries.id, logId))
    .returning()
    .get();

  return NextResponse.json({ ok: true, log: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const logId = Number(id);
  if (!Number.isFinite(logId)) {
    return NextResponse.json({ error: "Invalid log id" }, { status: 400 });
  }

  const deleted = db
    .delete(logEntries)
    .where(eq(logEntries.id, logId))
    .returning()
    .get();

  return NextResponse.json({ ok: true, deleted });
}
