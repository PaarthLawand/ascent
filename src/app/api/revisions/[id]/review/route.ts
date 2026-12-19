import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  revisionSchedules,
  roadmapItems,
  type RevisionResult,
} from "@/db/schema";
import { addDays, todayStr } from "@/lib/date";
import { evaluateTopicMasteryOnItemRevision } from "@/lib/engine/mastery";
import { eq } from "drizzle-orm";

const STAGE_DAYS = [1, 3, 7, 14, 30];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const scheduleId = Number(id);
  if (!Number.isFinite(scheduleId)) {
    return NextResponse.json({ error: "Invalid revision id" }, { status: 400 });
  }

  const body = await request.json();
  const result = body?.result as RevisionResult;
  if (!["got_it", "almost", "missed"].includes(result)) {
    return NextResponse.json({ error: "Invalid result" }, { status: 400 });
  }

  const sched = db
    .select()
    .from(revisionSchedules)
    .where(eq(revisionSchedules.id, scheduleId))
    .get();
  if (!sched) {
    return NextResponse.json({ error: "Revision not found" }, { status: 404 });
  }

  const item = db
    .select()
    .from(roadmapItems)
    .where(eq(roadmapItems.id, sched.itemId))
    .get();

  const today = todayStr();
  let nextStage = sched.stage;
  let nextDueDate = today;

  if (result === "got_it") {
    nextStage = Math.min(STAGE_DAYS.length - 1, sched.stage + 1);
    nextDueDate = addDays(today, STAGE_DAYS[nextStage]);
  } else if (result === "almost") {
    // Repeat current stage in 2 days
    nextStage = sched.stage;
    nextDueDate = addDays(today, 2);
  } else {
    // Missed it: go back a stage, due tomorrow
    nextStage = Math.max(0, sched.stage - 1);
    nextDueDate = addDays(today, 1);
  }

  db.update(revisionSchedules)
    .set({
      stage: nextStage,
      dueDate: nextDueDate,
      result,
      lastReviewedAt: new Date().toISOString(),
    })
    .where(eq(revisionSchedules.id, scheduleId))
    .run();

  if (item) {
    evaluateTopicMasteryOnItemRevision(item.topicId, result, today);
  }

  return NextResponse.json({
    ok: true,
    nextStage,
    nextDueDate,
    topicId: item?.topicId ?? null,
    itemTitle: item?.title ?? null,
  });
}
