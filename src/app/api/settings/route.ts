import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { cards, revisionSchedules, settings } from "@/db/schema";
import { addDays, daysBetween, todayStr } from "@/lib/date";
import { eq, gte } from "drizzle-orm";

export async function GET() {
  ensureTablesExist();
  const row = db.select().from(settings).limit(1).get();
  return NextResponse.json({ settings: row });
}

export async function PATCH(request: Request) {
  ensureTablesExist();
  const body = await request.json();
  const current = db.select().from(settings).limit(1).get();
  if (!current) {
    return NextResponse.json({ error: "Settings not found" }, { status: 404 });
  }

  const updates: Partial<typeof settings.$inferInsert> = {};

  if (body?.dailyMinutesAvailable !== undefined) {
    updates.dailyMinutesAvailable = Math.max(
      10,
      Math.min(480, Number(body.dailyMinutesAvailable) || 60)
    );
  }
  if (body?.weeklyApplicationTarget !== undefined) {
    updates.weeklyApplicationTarget = Math.max(
      0,
      Math.min(200, Number(body.weeklyApplicationTarget) || 5)
    );
  }
  if (
    body?.theme === "light" ||
    body?.theme === "dark" ||
    body?.theme === "system"
  ) {
    updates.theme = body.theme;
  }
  if (body?.targetApplyDate !== undefined) {
    updates.targetApplyDate = body.targetApplyDate
      ? String(body.targetApplyDate)
      : null;
  }
  if (body?.targetReadyDate !== undefined) {
    updates.targetReadyDate = body.targetReadyDate
      ? String(body.targetReadyDate)
      : null;
  }
  if (body?.plannedFirstItemId !== undefined) {
    updates.plannedFirstItemId = body.plannedFirstItemId
      ? Number(body.plannedFirstItemId)
      : null;
  }
  if (body?.plannedFirstDate !== undefined) {
    updates.plannedFirstDate = body.plannedFirstDate
      ? String(body.plannedFirstDate)
      : null;
  }
  if (body?.letterToSelf !== undefined) {
    const raw = body.letterToSelf ? String(body.letterToSelf).slice(0, 1000) : null;
    updates.letterToSelf = raw;
  }

  // Handle pause date range & shift revision/card due dates forward when newly pausing
  let shiftedDays = 0;
  if (body?.pauseStartDate !== undefined || body?.pauseEndDate !== undefined) {
    const newStart =
      body.pauseStartDate !== undefined
        ? body.pauseStartDate
          ? String(body.pauseStartDate)
          : null
        : current.pauseStartDate;
    const newEnd =
      body.pauseEndDate !== undefined
        ? body.pauseEndDate
          ? String(body.pauseEndDate)
          : null
        : current.pauseEndDate;

    updates.pauseStartDate = newStart;
    updates.pauseEndDate = newEnd;

    if (
      newStart &&
      newEnd &&
      newEnd >= newStart &&
      (newStart !== current.pauseStartDate || newEnd !== current.pauseEndDate)
    ) {
      const today = todayStr();
      const newSpan = daysBetween(newStart, newEnd) + 1;
      const oldSpan =
        current.pauseStartDate &&
        current.pauseEndDate &&
        current.pauseEndDate >= current.pauseStartDate
          ? daysBetween(current.pauseStartDate, current.pauseEndDate) + 1
          : 0;
      const delta = newSpan - oldSpan;

      if (delta > 0) {
        shiftedDays = delta;
        const revRows = db
          .select()
          .from(revisionSchedules)
          .where(gte(revisionSchedules.dueDate, newStart < today ? newStart : today))
          .all();
        for (const r of revRows) {
          db.update(revisionSchedules)
            .set({ dueDate: addDays(r.dueDate, delta) })
            .where(eq(revisionSchedules.id, r.id))
            .run();
        }
        const cardRows = db
          .select()
          .from(cards)
          .where(gte(cards.dueDate, newStart < today ? newStart : today))
          .all();
        for (const c of cardRows) {
          db.update(cards)
            .set({ dueDate: addDays(c.dueDate, delta) })
            .where(eq(cards.id, c.id))
            .run();
        }
      }
    }
  }

  const updated = db
    .update(settings)
    .set(updates)
    .where(eq(settings.id, current.id))
    .returning()
    .get();

  return NextResponse.json({ ok: true, settings: updated, shiftedDays });
}
