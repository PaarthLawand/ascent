import { NextResponse } from "next/server";
import { db } from "@/db";
import { subtopics } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const subId = Number(id);
  if (!Number.isFinite(subId)) {
    return NextResponse.json({ error: "Invalid subtopic id" }, { status: 400 });
  }
  const body = await request.json();
  const masteryLevel = Math.max(0, Math.min(4, Number(body?.masteryLevel ?? 0)));

  db.update(subtopics)
    .set({ masteryLevel })
    .where(eq(subtopics.id, subId))
    .run();

  return NextResponse.json({ ok: true, masteryLevel });
}
