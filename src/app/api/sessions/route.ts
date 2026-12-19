import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { sessions, type SessionTier } from "@/db/schema";
import { todayStr } from "@/lib/date";

export async function POST(request: Request) {
  ensureSeeded();
  const body = await request.json();
  const tier = body?.tierCompleted as SessionTier;
  const minutesSpent = Math.max(0, Number(body?.minutesSpent ?? 15) || 0);
  const note = String(body?.note ?? "").trim();

  if (!["floor", "standard", "stretch"].includes(tier)) {
    return NextResponse.json({ error: "Invalid tier" }, { status: 400 });
  }

  const today = todayStr();
  const inserted = db
    .insert(sessions)
    .values({
      date: today,
      tierCompleted: tier,
      minutesSpent,
      note,
      completedAt: new Date().toISOString(),
    })
    .returning()
    .get();

  return NextResponse.json({ ok: true, session: inserted });
}
