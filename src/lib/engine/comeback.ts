import { db } from "@/db";
import { cards, logEntries, revisionSchedules, sessions } from "@/db/schema";
import { addDays, daysBetween, todayStr } from "@/lib/date";
import { asc, desc, eq, lt, ne } from "drizzle-orm";

const MAX_REVISIONS_PER_DAY_ON_COMEBACK = 10;

export interface ComebackStatus {
  isComebackMode: boolean;
}

/**
 * If the user hasn't had an active day (completed tier OR any daily log entry) for 2+ days:
 * - Comeback Mode is active (until they log or complete a session today).
 * - Silently reschedules past-due revisions & cards into a manageable queue (max 10/day).
 */
export function checkAndApplyComebackMode(
  today: string = todayStr()
): ComebackStatus {
  const completedToday = db
    .select()
    .from(sessions)
    .where(eq(sessions.date, today))
    .all()
    .some((s) => s.tierCompleted !== "none");

  const loggedToday =
    db.select().from(logEntries).where(eq(logEntries.date, today)).all().length >
    0;

  if (completedToday || loggedToday) {
    return { isComebackMode: false };
  }

  const lastSession = db
    .select()
    .from(sessions)
    .where(ne(sessions.tierCompleted, "none"))
    .orderBy(desc(sessions.date))
    .limit(1)
    .get();

  const lastLog = db
    .select()
    .from(logEntries)
    .orderBy(desc(logEntries.date))
    .limit(1)
    .get();

  const lastActiveDate =
    lastSession && lastLog
      ? lastSession.date > lastLog.date
        ? lastSession.date
        : lastLog.date
      : lastSession?.date ?? lastLog?.date ?? null;

  if (!lastActiveDate) {
    return { isComebackMode: false };
  }

  const gapDays = daysBetween(lastActiveDate, today);
  if (gapDays < 2) {
    return { isComebackMode: false };
  }

  // Silently reschedule past-due item revisions (max 10/day)
  const pastDueRevs = db
    .select()
    .from(revisionSchedules)
    .where(lt(revisionSchedules.dueDate, today))
    .orderBy(asc(revisionSchedules.dueDate), asc(revisionSchedules.id))
    .all();

  if (pastDueRevs.length > 0) {
    let dayOffset = 0;
    let countForDay = db
      .select()
      .from(revisionSchedules)
      .where(eq(revisionSchedules.dueDate, today))
      .all().length;

    for (const rev of pastDueRevs) {
      while (countForDay >= MAX_REVISIONS_PER_DAY_ON_COMEBACK) {
        dayOffset += 1;
        const target = addDays(today, dayOffset);
        countForDay = db
          .select()
          .from(revisionSchedules)
          .where(eq(revisionSchedules.dueDate, target))
          .all().length;
      }
      db.update(revisionSchedules)
        .set({ dueDate: addDays(today, dayOffset) })
        .where(eq(revisionSchedules.id, rev.id))
        .run();
      countForDay += 1;
    }
  }

  // Silently reschedule past-due cards (max 10/day)
  const pastDueCards = db
    .select()
    .from(cards)
    .where(lt(cards.dueDate, today))
    .orderBy(asc(cards.dueDate), asc(cards.id))
    .all();

  if (pastDueCards.length > 0) {
    let dayOffset = 0;
    let countForDay = db
      .select()
      .from(cards)
      .where(eq(cards.dueDate, today))
      .all().length;

    for (const card of pastDueCards) {
      while (countForDay >= MAX_REVISIONS_PER_DAY_ON_COMEBACK) {
        dayOffset += 1;
        const target = addDays(today, dayOffset);
        countForDay = db
          .select()
          .from(cards)
          .where(eq(cards.dueDate, target))
          .all().length;
      }
      db.update(cards)
        .set({ dueDate: addDays(today, dayOffset) })
        .where(eq(cards.id, card.id))
        .run();
      countForDay += 1;
    }
  }

  return { isComebackMode: true };
}
