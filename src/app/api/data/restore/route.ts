import { NextResponse } from "next/server";
import { createSafetySnapshot, db, sqlite } from "@/db";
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

export async function POST(request: Request) {
  ensureTablesExist();
  const payload = await request.json();
  const data = payload?.data;

  if (!data || typeof data !== "object") {
    return NextResponse.json(
      { error: "Invalid backup file format." },
      { status: 400 }
    );
  }

  createSafetySnapshot("before-restore");
  const tx = sqlite.transaction(() => {
    // Clear existing in FK-safe order
    sqlite.exec(`
      DELETE FROM debriefs;
      DELETE FROM weekly_reviews;
      DELETE FROM applications;
      DELETE FROM mock_events;
      DELETE FROM revision_schedules;
      DELETE FROM gap_entries;
      DELETE FROM cards;
      DELETE FROM problem_logs;
      DELETE FROM log_entries;
      DELETE FROM sessions;
      DELETE FROM roadmap_items;
      DELETE FROM subtopics;
      DELETE FROM topics;
      DELETE FROM settings;
    `);

    if (Array.isArray(data.topics) && data.topics.length) {
      db.insert(topics).values(data.topics).run();
    }
    if (Array.isArray(data.subtopics) && data.subtopics.length) {
      db.insert(subtopics).values(data.subtopics).run();
    }
    if (Array.isArray(data.roadmapItems) && data.roadmapItems.length) {
      db.insert(roadmapItems).values(data.roadmapItems).run();
    }
    if (
      Array.isArray(data.revisionSchedules) &&
      data.revisionSchedules.length
    ) {
      db.insert(revisionSchedules).values(data.revisionSchedules).run();
    }
    if (Array.isArray(data.logEntries) && data.logEntries.length) {
      db.insert(logEntries).values(data.logEntries).run();
    }
    if (Array.isArray(data.cards) && data.cards.length) {
      db.insert(cards).values(data.cards).run();
    }
    if (Array.isArray(data.gapEntries) && data.gapEntries.length) {
      db.insert(gapEntries).values(data.gapEntries).run();
    }
    if (Array.isArray(data.problemLogs) && data.problemLogs.length) {
      db.insert(problemLogs).values(data.problemLogs).run();
    }
    if (Array.isArray(data.sessions) && data.sessions.length) {
      db.insert(sessions).values(data.sessions).run();
    }
    if (Array.isArray(data.mockEvents) && data.mockEvents.length) {
      db.insert(mockEvents).values(data.mockEvents).run();
    }
    if (Array.isArray(data.applications) && data.applications.length) {
      db.insert(applications).values(data.applications).run();
    }
    if (Array.isArray(data.debriefs) && data.debriefs.length) {
      db.insert(debriefs).values(data.debriefs).run();
    }
    if (Array.isArray(data.weeklyReviews) && data.weeklyReviews.length) {
      db.insert(weeklyReviews).values(data.weeklyReviews).run();
    }
    if (Array.isArray(data.settings) && data.settings.length) {
      db.insert(settings).values(data.settings).run();
    } else {
      db.insert(settings)
        .values({
          dailyMinutesAvailable: 60,
          weeklyApplicationTarget: 5,
          currentPhase: "foundation",
          theme: "system",
        })
        .run();
    }
  });

  try {
    tx();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to restore backup file.",
      },
      { status: 400 }
    );
  }
}
