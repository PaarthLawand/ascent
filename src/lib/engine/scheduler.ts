import { addDays, todayStr } from "@/lib/date";

export type ReviewGrade = "got_it" | "almost" | "missed";

export interface CardScheduleInput {
  ease: number;
  intervalDays: number;
  repetitions: number;
  timesCorrect: number;
  timesWrong: number;
}

export interface CardScheduleResult {
  ease: number;
  intervalDays: number;
  repetitions: number;
  dueDate: string;
  timesCorrect: number;
  timesWrong: number;
  lastReviewedAt: string;
}

const LEITNER_STEPS = [1, 3, 7, 14, 30];

export function scheduleCardReview(
  card: CardScheduleInput,
  grade: ReviewGrade,
  today: string = todayStr()
): CardScheduleResult {
  let { ease, intervalDays, repetitions, timesCorrect, timesWrong } = card;

  if (grade === "got_it") {
    if (repetitions < LEITNER_STEPS.length) {
      intervalDays = LEITNER_STEPS[repetitions];
    } else {
      intervalDays = Math.min(90, Math.round(intervalDays * ease));
    }
    repetitions += 1;
    ease = Math.min(3.0, Number((ease + 0.1).toFixed(2)));
    timesCorrect += 1;
  } else if (grade === "almost") {
    intervalDays = Math.max(1, Math.min(7, Math.round(intervalDays * 0.75) || 1));
    ease = Math.max(1.3, Number((ease - 0.1).toFixed(2)));
    timesCorrect += 1;
  } else {
    // missed
    repetitions = 0;
    intervalDays = 1;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    timesWrong += 1;
  }

  return {
    ease,
    intervalDays,
    repetitions,
    dueDate: addDays(today, intervalDays),
    timesCorrect,
    timesWrong,
    lastReviewedAt: new Date().toISOString(),
  };
}
