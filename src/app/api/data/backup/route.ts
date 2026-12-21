import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  applications,
  cards,
  debriefs,
  gapEntries,
  logEntries,
  mockEvents,
  problemLogs,
  revisionSchedules,
  roadmapItems,
  sessions,
  settings,
  subtopics,
  topics,
  weeklyReviews,
} from "@/db/schema";
import { todayStr } from "@/lib/date";
import { eq } from "drizzle-orm";

export async function GET() {
  ensureTablesExist();

  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      topics: db.select().from(topics).all(),
      subtopics: db.select().from(subtopics).all(),
      roadmapItems: db.select().from(roadmapItems).all(),
      revisionSchedules: db.select().from(revisionSchedules).all(),
      logEntries: db.select().from(logEntries).all(),
      cards: db.select().from(cards).all(),
      gapEntries: db.select().from(gapEntries).all(),
      problemLogs: db.select().from(problemLogs).all(),
      sessions: db.select().from(sessions).all(),
      mockEvents: db.select().from(mockEvents).all(),
      applications: db.select().from(applications).all(),
      debriefs: db.select().from(debriefs).all(),
      weeklyReviews: db.select().from(weeklyReviews).all(),
      settings: db.select().from(settings).all(),
    },
  };

  const currentSettings = db.select().from(settings).limit(1).get();
  if (currentSettings) {
    db.update(settings)
      .set({ lastBackupAt: new Date().toISOString() })
      .where(eq(settings.id, currentSettings.id))
      .run();
  }

  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="ascent-backup-${todayStr()}.json"`,
    },
  });
}
