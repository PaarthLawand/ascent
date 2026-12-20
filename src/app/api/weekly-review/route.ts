import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { weeklyReviews } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { todayStr } from "@/lib/date";

function getWeekStart(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

export async function GET() {
  ensureTablesExist();
  const rows = db
    .select()
    .from(weeklyReviews)
    .orderBy(desc(weeklyReviews.weekStart), desc(weeklyReviews.id))
    .all();
  return NextResponse.json({ reviews: rows });
}

export async function POST(request: Request) {
  ensureTablesExist();
  const body = await request.json();
  const worked = String(body?.worked ?? "").trim();
  const focus = String(body?.focus ?? "").trim();

  if (!worked && !focus) {
    return NextResponse.json(
      { error: "Share at least one reflection before saving." },
      { status: 400 }
    );
  }

  const weekStart = body?.weekStart
    ? String(body.weekStart)
    : getWeekStart(todayStr());

  const existing = db
    .select()
    .from(weeklyReviews)
    .where(eq(weeklyReviews.weekStart, weekStart))
    .get();

  if (existing) {
    const updated = db
      .update(weeklyReviews)
      .set({ worked, focus, createdAt: new Date().toISOString() })
      .where(eq(weeklyReviews.id, existing.id))
      .returning()
      .get();
    return NextResponse.json({ ok: true, review: updated });
  }

  const inserted = db
    .insert(weeklyReviews)
    .values({
      weekStart,
      worked,
      focus,
      createdAt: new Date().toISOString(),
    })
    .returning()
    .get();

  return NextResponse.json({ ok: true, review: inserted });
}
