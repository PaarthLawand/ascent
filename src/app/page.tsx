import { db } from "@/db";
import {
  applications,
  logEntries,
  mockEvents,
  roadmapItems,
  sessions,
  topics,
} from "@/db/schema";
import { generateTodaySession } from "@/lib/engine/session";
import {
  getActiveDaysLast30,
  getProofWallData,
  getReadinessSummary,
} from "@/lib/stats";
import { addDays, getGreeting } from "@/lib/date";
import { TodaySession } from "@/components/TodaySession";
import { eq, gte } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const plan = generateTodaySession();
  const activeDaysLast30 = getActiveDaysLast30(plan.today);
  const proof = getProofWallData(plan.today);
  const readiness = getReadinessSummary();
  const greeting = getGreeting();

  // Last 30 calendar dates + active set
  const last30Dates: string[] = [];
  for (let i = 29; i >= 0; i--) {
    last30Dates.push(addDays(plan.today, -i));
  }
  const thirtyStart = last30Dates[0];

  const recentSessions = db
    .select({ date: sessions.date, tierCompleted: sessions.tierCompleted })
    .from(sessions)
    .where(gte(sessions.date, thirtyStart))
    .all();
  const recentLogs = db
    .select({ date: logEntries.date, minutes: logEntries.minutes })
    .from(logEntries)
    .where(gte(logEntries.date, thirtyStart))
    .all();

  const activeDateSet = new Set<string>([
    ...recentSessions
      .filter((s) => s.tierCompleted !== "none")
      .map((s) => s.date),
    ...recentLogs.map((l) => l.date),
  ]);

  // 8-week sparkline (active days per week, oldest -> newest)
  const sparkline8W: number[] = [];
  const fiftySixStart = addDays(plan.today, -55);
  const all8WSessions = db
    .select({ date: sessions.date, tierCompleted: sessions.tierCompleted })
    .from(sessions)
    .where(gte(sessions.date, fiftySixStart))
    .all();
  const all8WLogs = db
    .select({ date: logEntries.date })
    .from(logEntries)
    .where(gte(logEntries.date, fiftySixStart))
    .all();
  const set8W = new Set<string>([
    ...all8WSessions
      .filter((s) => s.tierCompleted !== "none")
      .map((s) => s.date),
    ...all8WLogs.map((l) => l.date),
  ]);
  for (let w = 7; w >= 0; w--) {
    let count = 0;
    for (let d = 0; d < 7; d++) {
      const dateStr = addDays(plan.today, -(w * 7 + d));
      if (set8W.has(dateStr)) count += 1;
    }
    sparkline8W.push(count);
  }

  const weekStart = addDays(plan.today, -6);
  const itemsDoneThisWeek = db
    .select({ completedAt: roadmapItems.completedAt })
    .from(roadmapItems)
    .all()
    .filter((i) => i.completedAt && i.completedAt.slice(0, 10) >= weekStart)
    .length;

  const todayLogs = db
    .select({ minutes: logEntries.minutes })
    .from(logEntries)
    .where(eq(logEntries.date, plan.today))
    .all();
  const loggedMinutesToday = todayLogs.reduce((acc, l) => acc + l.minutes, 0);

  // Unused query safeguard kept minimal
  void applications;
  void mockEvents;
  void topics;

  return (
    <TodaySession
      greeting={greeting}
      activeDaysLast30={activeDaysLast30}
      activeDatesArray={Array.from(activeDateSet)}
      last30Dates={last30Dates}
      sparkline8W={sparkline8W}
      itemsDoneThisWeek={itemsDoneThisWeek}
      cardsDueCount={plan.standard.cards.length + plan.standard.revisions.length}
      loggedMinutesToday={loggedMinutesToday}
      overallReadinessPct={readiness.overallPct}
      plan={plan}
      proofTotals={proof.totals}
      recentWins={proof.timeline}
    />
  );
}
