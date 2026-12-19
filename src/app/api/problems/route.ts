import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { problemLogs, type Difficulty } from "@/db/schema";
import { todayStr } from "@/lib/date";
import { evaluateTopicMasteryOnProblem } from "@/lib/engine/mastery";

export async function POST(request: Request) {
  ensureSeeded();
  const body = await request.json();

  const title = String(body?.title ?? "").trim();
  const platform = String(body?.platform ?? "LeetCode").trim() || "LeetCode";
  const url = String(body?.url ?? "").trim();
  const topicId = Number(body?.topicId);
  const difficulty = (body?.difficulty ?? "easy") as Difficulty;
  const solved = Boolean(body?.solved ?? true);
  const neededHint = Boolean(body?.neededHint ?? false);
  const timeTakenMin = Math.max(1, Number(body?.timeTakenMin ?? 20) || 20);

  if (!title || !Number.isFinite(topicId)) {
    return NextResponse.json(
      { error: "Problem title and topic are required." },
      { status: 400 }
    );
  }

  const today = todayStr();

  const inserted = db
    .insert(problemLogs)
    .values({
      title,
      platform,
      url,
      topicId,
      difficulty: ["easy", "medium", "hard"].includes(difficulty)
        ? difficulty
        : "easy",
      solved,
      timeTakenMin,
      neededHint,
      date: today,
    })
    .returning()
    .get();

  evaluateTopicMasteryOnProblem(topicId, solved, neededHint, today);

  return NextResponse.json({ ok: true, problem: inserted });
}
