import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { cards } from "@/db/schema";
import { addDays, todayStr } from "@/lib/date";

export async function POST(request: Request) {
  ensureTablesExist();
  const body = await request.json();
  const items = Array.isArray(body?.cards) ? body.cards : [body];

  const today = todayStr();
  const nowIso = new Date().toISOString();
  const dueDate = addDays(today, 1);

  const createdIds: number[] = [];

  for (const c of items) {
    const topicId = Number(c?.topicId);
    const question = String(c?.question ?? "").trim();
    const answer = String(c?.answer ?? "").trim();
    if (!Number.isFinite(topicId) || !question || !answer) continue;

    const inserted = db
      .insert(cards)
      .values({
        topicId,
        question,
        answer,
        source: "manual",
        createdAt: nowIso,
        ease: 2.5,
        intervalDays: 1,
        repetitions: 0,
        dueDate,
        timesCorrect: 0,
        timesWrong: 0,
      })
      .returning({ id: cards.id })
      .get();

    createdIds.push(inserted.id);
  }

  return NextResponse.json({ ok: true, createdIds });
}
