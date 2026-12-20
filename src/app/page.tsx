import { db } from "@/db";
import {
  applications,
  logEntries,
  mockEvents,
  topics,
} from "@/db/schema";
import { generateTodaySession } from "@/lib/engine/session";
import {
  getActiveDaysLast30,
  getProofWallData,
  getReadinessSummary,
} from "@/lib/stats";
import { getGreeting } from "@/lib/date";
import { TodaySession } from "@/components/TodaySession";
import type { SkyMilestoneFlag } from "@/components/LivingSky";
import { eq, gte } from "drizzle-orm";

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

  // Derive milestone flags from existing tables
  const solidTopics = db
    .select({ id: topics.id, name: topics.name })
    .from(topics)
    .where(gte(topics.masteryLevel, 3))
    .all();
  const mocks = db
    .select({ id: mockEvents.id, type: mockEvents.type })
    .from(mockEvents)
    .all();
  const apps = db
    .select({ id: applications.id, company: applications.company })
    .from(applications)
    .all();

  const milestones: SkyMilestoneFlag[] = [
    ...solidTopics.map((t) => ({
      id: `topic-${t.id}`,
      label: t.name,
      kind: "topic" as const,
    })),
    ...mocks.map((m) => ({
      id: `mock-${m.id}`,
      label: m.type,
      kind: "mock" as const,
    })),
    ...apps.map((a) => ({
      id: `app-${a.id}`,
      label: a.company,
      kind: "application" as const,
    })),
  ];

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
      milestones={milestones}
      plan={plan}
      proofTotals={proof.totals}
      recentWins={proof.timeline}
    />
  );
}
