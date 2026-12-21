import { NextResponse } from "next/server";
import { createSafetySnapshot, db, sqlite } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { settings } from "@/db/schema";

export async function POST(request: Request) {
  ensureTablesExist();
  const body = await request.json();
  const mode = body?.mode as "clear_activity" | "delete_all";

  if (mode === "clear_activity") {
    createSafetySnapshot("before-clear-activity");
    const tx = sqlite.transaction(() => {
      sqlite.exec(`
        DELETE FROM log_entries;
        DELETE FROM sessions;
        DELETE FROM problem_logs;
        DELETE FROM gap_entries;
        DELETE FROM cards;
        DELETE FROM revision_schedules;
        DELETE FROM debriefs;
        DELETE FROM mock_events;
        DELETE FROM weekly_reviews;
        UPDATE settings SET planned_first_item_id = NULL, planned_first_date = NULL;
        UPDATE topics SET mastery_level = 0, last_practiced_at = NULL, last_level3_pass_at = NULL;
        UPDATE subtopics SET mastery_level = 0;
        UPDATE roadmap_items SET status = 'todo', completed_at = NULL, stopped_at = NULL, deferred_date = NULL;
      `);
    });
    tx();
    return NextResponse.json({ ok: true, mode });
  }

  if (mode === "delete_all") {
    createSafetySnapshot("before-delete-all");
    const tx = sqlite.transaction(() => {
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
      db.insert(settings)
        .values({
          dailyMinutesAvailable: 60,
          weeklyApplicationTarget: 5,
          currentPhase: "foundation",
          theme: "system",
          pauseStartDate: null,
          pauseEndDate: null,
          targetApplyDate: null,
          targetReadyDate: null,
          plannedFirstItemId: null,
          plannedFirstDate: null,
          letterToSelf: null,
        })
        .run();
    });
    tx();
    return NextResponse.json({ ok: true, mode });
  }

  return NextResponse.json({ error: "Invalid reset mode" }, { status: 400 });
}
