import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const CATEGORIES = [
  "DSA",
  "CS Fundamentals",
  "Dev/Projects",
  "Career",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CARD_SOURCES = ["manual", "gap_log", "seed"] as const;
export type CardSource = (typeof CARD_SOURCES)[number];

export const GAP_SOURCES = ["practice", "mock", "OA", "interview"] as const;
export type GapSource = (typeof GAP_SOURCES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const SESSION_TIERS = ["none", "floor", "standard", "stretch"] as const;
export type SessionTier = (typeof SESSION_TIERS)[number];

export const ROADMAP_ITEM_TYPES = [
  "learn",
  "practice",
  "project",
  "revise",
] as const;
export type RoadmapItemType = (typeof ROADMAP_ITEM_TYPES)[number];

export const ROADMAP_STATUSES = ["todo", "in_progress", "done"] as const;
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];

export const LOG_ACTIVITIES = [
  "learned",
  "revised",
  "practiced",
  "built",
] as const;
export type LogActivity = (typeof LOG_ACTIVITIES)[number];

export const REVISION_RESULTS = ["got_it", "almost", "missed"] as const;
export type RevisionResult = (typeof REVISION_RESULTS)[number];

export const topics = sqliteTable("topics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  name: text("name").notNull(),
  category: text("category").$type<Category>().notNull().default("DSA"),
  parentTopicId: integer("parent_topic_id"),
  orderIndex: integer("order_index").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  prerequisiteIds: text("prerequisite_ids"), // JSON array of topic IDs
  masteryLevel: integer("mastery_level").notNull().default(0), // 0-4
  weight: integer("weight").notNull().default(3), // 1-5 importance for interviews
  lastPracticedAt: text("last_practiced_at"),
  lastLevel3PassAt: text("last_level3_pass_at"),
});

export const subtopics = sqliteTable("subtopics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  topicId: integer("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  masteryLevel: integer("mastery_level").notNull().default(0),
});

export const roadmapItems = sqliteTable("roadmap_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  topicId: integer("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  resourceName: text("resource_name"),
  resourceUrl: text("resource_url"),
  type: text("type").$type<RoadmapItemType>().notNull().default("learn"),
  orderIndex: integer("order_index").notNull().default(0),
  status: text("status").$type<RoadmapStatus>().notNull().default("todo"),
  estimatedMinutes: integer("estimated_minutes"),
  notes: text("notes"),
  stoppedAt: text("stopped_at"),
  deferredDate: text("deferred_date"),
  completedAt: text("completed_at"),
});

export const revisionSchedules = sqliteTable("revision_schedules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  itemId: integer("item_id")
    .notNull()
    .references(() => roadmapItems.id, { onDelete: "cascade" }),
  dueDate: text("due_date").notNull(), // YYYY-MM-DD
  stage: integer("stage").notNull().default(0), // 0..4 => +1, +3, +7, +14, +30
  result: text("result").$type<RevisionResult>(),
  lastReviewedAt: text("last_reviewed_at"),
});

export const logEntries = sqliteTable("log_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  date: text("date").notNull(), // YYYY-MM-DD
  roadmapItemId: integer("roadmap_item_id").references(() => roadmapItems.id, {
    onDelete: "set null",
  }),
  customTitle: text("custom_title"),
  topicId: integer("topic_id").references(() => topics.id, {
    onDelete: "set null",
  }),
  activity: text("activity").$type<LogActivity>().notNull().default("learned"),
  minutes: integer("minutes").notNull().default(15),
  note: text("note"),
  createdAt: text("created_at").notNull(),
});

export const cards = sqliteTable("cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  topicId: integer("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  source: text("source").$type<CardSource>().notNull().default("manual"),
  createdAt: text("created_at").notNull(),
  ease: real("ease").notNull().default(2.5),
  intervalDays: integer("interval_days").notNull().default(1),
  repetitions: integer("repetitions").notNull().default(0),
  dueDate: text("due_date").notNull(), // YYYY-MM-DD
  timesCorrect: integer("times_correct").notNull().default(0),
  timesWrong: integer("times_wrong").notNull().default(0),
  lastReviewedAt: text("last_reviewed_at"),
});

export const gapEntries = sqliteTable("gap_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  topicId: integer("topic_id").references(() => topics.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  whatIGotWrong: text("what_i_got_wrong").notNull(),
  correctUnderstanding: text("correct_understanding").notNull(),
  source: text("source").$type<GapSource>().notNull().default("practice"),
  createdAt: text("created_at").notNull(),
  linkedCardId: integer("linked_card_id").references(() => cards.id, {
    onDelete: "set null",
  }),
});

export const problemLogs = sqliteTable("problem_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  title: text("title").notNull(),
  platform: text("platform").notNull().default("LeetCode"),
  url: text("url").default(""),
  topicId: integer("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  difficulty: text("difficulty").$type<Difficulty>().notNull().default("easy"),
  solved: integer("solved", { mode: "boolean" }).notNull().default(true),
  timeTakenMin: integer("time_taken_min").notNull().default(20),
  neededHint: integer("needed_hint", { mode: "boolean" }).notNull().default(false),
  date: text("date").notNull(), // YYYY-MM-DD
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  date: text("date").notNull(), // YYYY-MM-DD
  tierCompleted: text("tier_completed")
    .$type<SessionTier>()
    .notNull()
    .default("none"),
  minutesSpent: integer("minutes_spent").notNull().default(0),
  note: text("note").default(""),
  completedAt: text("completed_at"),
});

// Out-of-scope for MVP UI, schema ready for future phases
export const mockEvents = sqliteTable("mock_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  date: text("date").notNull(),
  type: text("type").notNull(),
  score: integer("score").notNull(),
  maxScore: integer("max_score").notNull(),
  notes: text("notes").default(""),
});

export const applications = sqliteTable("applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  company: text("company").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull().default("wishlist"),
  appliedDate: text("applied_date"),
  referral: integer("referral", { mode: "boolean" }).notNull().default(false),
  notes: text("notes").default(""),
  nextActionDate: text("next_action_date"),
});

export const debriefs = sqliteTable("debriefs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  applicationId: integer("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" }),
  whatWasAsked: text("what_was_asked").notNull(),
  whatStumpedMe: text("what_stumped_me").notNull(),
  createdAt: text("created_at").notNull(),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  dailyMinutesAvailable: integer("daily_minutes_available").notNull().default(60),
  weeklyApplicationTarget: integer("weekly_application_target")
    .notNull()
    .default(5),
  currentPhase: text("current_phase").notNull().default("foundation"),
  theme: text("theme").$type<"light" | "dark" | "system">().notNull().default("system"),
  pauseStartDate: text("pause_start_date"),
  pauseEndDate: text("pause_end_date"),
  targetApplyDate: text("target_apply_date"),
  targetReadyDate: text("target_ready_date"),
  plannedFirstItemId: integer("planned_first_item_id"),
  plannedFirstDate: text("planned_first_date"),
  letterToSelf: text("letter_to_self"),
  lastBackupAt: text("last_backup_at"),
});

export const weeklyReviews = sqliteTable("weekly_reviews", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  weekStart: text("week_start").notNull(), // YYYY-MM-DD
  worked: text("worked").notNull(),
  focus: text("focus").notNull(),
  createdAt: text("created_at").notNull(),
});
