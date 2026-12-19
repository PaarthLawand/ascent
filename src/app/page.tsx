import { db } from "@/db";
import { logEntries } from "@/db/schema";
import { generateTodaySession } from "@/lib/engine/session";
import {
  getActiveDaysLast30,
  getProofWallData,
  getReadinessSummary,
} from "@/lib/stats";
import { getGreeting } from "@/lib/date";
import { TodaySession } from "@/components/TodaySession";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const plan = generateTodaySession();
  const activeDaysLast30 = getActiveDaysLast30(plan.today);
  const proof = getProofWallData(plan.today);
  const readiness = getReadinessSummary();
  const greeting = getGreeting();

  const todayLogs = db
    .select({ minutes: logEntries.minutes })
    .from(logEntries)
    .where(eq(logEntries.date, plan.today))
    .all();
  const loggedMinutesToday = todayLogs.reduce((acc, l) => acc + l.minutes, 0);

  const nextWaypoint =
    plan.standard.items[0]?.topicName ??
    plan.floor.items[0]?.topicName ??
    null;

  return (
    <TodaySession
      greeting={greeting}
      activeDaysLast30={activeDaysLast30}
      loggedMinutesToday={loggedMinutesToday}
      overallReadinessPct={readiness.overallPct}
      nextWaypoint={nextWaypoint}
      plan={plan}
      proofTotals={proof.totals}
      recentWins={proof.timeline}
    />
  );
}
