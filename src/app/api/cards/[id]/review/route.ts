import { NextResponse } from "next/server";
import { db } from "@/db";
import { cards } from "@/db/schema";
import { eq } from "drizzle-orm";
import { scheduleCardReview, type ReviewGrade } from "@/lib/engine/scheduler";
import { evaluateTopicMasteryOnCardReview } from "@/lib/engine/mastery";
import { todayStr } from "@/lib/date";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cardId = Number(id);
  if (!Number.isFinite(cardId)) {
    return NextResponse.json({ error: "Invalid card id" }, { status: 400 });
  }

  const body = await request.json();
  const grade = body?.grade as ReviewGrade;
  if (!["got_it", "almost", "missed"].includes(grade)) {
    return NextResponse.json({ error: "Invalid grade" }, { status: 400 });
  }

  const card = db.select().from(cards).where(eq(cards.id, cardId)).get();
  if (!card) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  const today = todayStr();
  const updated = scheduleCardReview(card, grade, today);

  db.update(cards).set(updated).where(eq(cards.id, cardId)).run();
  evaluateTopicMasteryOnCardReview(card.topicId, grade, today);

  return NextResponse.json({
    ok: true,
    nextDueDate: updated.dueDate,
    intervalDays: updated.intervalDays,
  });
}
