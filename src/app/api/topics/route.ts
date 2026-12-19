import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { topics } from "@/db/schema";
import { asc } from "drizzle-orm";

export async function GET() {
  ensureSeeded();
  const rows = db
    .select({
      id: topics.id,
      name: topics.name,
      category: topics.category,
      masteryLevel: topics.masteryLevel,
    })
    .from(topics)
    .orderBy(asc(topics.category), asc(topics.name))
    .all();

  return NextResponse.json({ topics: rows });
}
