import { db, sqlite } from "./index";
import {
  topics,
  settings,
  type Category,
} from "./schema";
import { count } from "drizzle-orm";

interface TopicTemplate {
  name: string;
  category: Category;
  weight: number;
}

export const STARTER_TOPIC_TEMPLATE: TopicTemplate[] = [
  // DSA
  { name: "Arrays & Strings", category: "DSA", weight: 5 },
  { name: "Hashing", category: "DSA", weight: 5 },
  { name: "Two Pointers & Sliding Window", category: "DSA", weight: 5 },
  { name: "Binary Search", category: "DSA", weight: 5 },
  { name: "Linked List", category: "DSA", weight: 3 },
  { name: "Stack & Queue", category: "DSA", weight: 4 },
  { name: "Recursion & Backtracking", category: "DSA", weight: 4 },
  { name: "Trees", category: "DSA", weight: 5 },
  { name: "BST", category: "DSA", weight: 3 },
  { name: "Heaps", category: "DSA", weight: 4 },
  { name: "Graphs (BFS/DFS, shortest path)", category: "DSA", weight: 5 },
  { name: "Greedy", category: "DSA", weight: 4 },
  { name: "Dynamic Programming", category: "DSA", weight: 5 },
  { name: "Tries", category: "DSA", weight: 2 },
  { name: "Bit Manipulation", category: "DSA", weight: 2 },

  // CS Fundamentals
  { name: "OOP", category: "CS Fundamentals", weight: 5 },
  { name: "DBMS (normalization, transactions, indexing)", category: "CS Fundamentals", weight: 5 },
  { name: "SQL", category: "CS Fundamentals", weight: 4 },
  { name: "Operating Systems", category: "CS Fundamentals", weight: 5 },
  { name: "Computer Networks", category: "CS Fundamentals", weight: 4 },
  { name: "System Design basics", category: "CS Fundamentals", weight: 3 },
  { name: "Low-Level Design basics", category: "CS Fundamentals", weight: 3 },

  // Dev/Projects
  { name: "Project 1", category: "Dev/Projects", weight: 5 },
  { name: "Project 2", category: "Dev/Projects", weight: 4 },
  { name: "Git", category: "Dev/Projects", weight: 3 },
  { name: "REST/APIs", category: "Dev/Projects", weight: 4 },

  // Career
  { name: "Resume", category: "Career", weight: 5 },
  { name: "Behavioral/HR answers", category: "Career", weight: 4 },
  { name: "Company list", category: "Career", weight: 3 },
];

let schemaChecked = false;

export function ensureTablesExist() {
  if (schemaChecked) return;

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'DSA',
      parent_topic_id INTEGER,
      order_index INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 0,
      prerequisite_ids TEXT,
      mastery_level INTEGER NOT NULL DEFAULT 0,
      weight INTEGER NOT NULL DEFAULT 3,
      last_practiced_at TEXT,
      last_level3_pass_at TEXT
    );
    CREATE TABLE IF NOT EXISTS subtopics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      mastery_level INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS roadmap_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      resource_name TEXT,
      resource_url TEXT,
      type TEXT NOT NULL DEFAULT 'learn',
      order_index INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'todo',
      estimated_minutes INTEGER,
      notes TEXT,
      stopped_at TEXT,
      deferred_date TEXT,
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS revision_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      item_id INTEGER NOT NULL REFERENCES roadmap_items(id) ON DELETE CASCADE,
      due_date TEXT NOT NULL,
      stage INTEGER NOT NULL DEFAULT 0,
      result TEXT,
      last_reviewed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS log_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT NOT NULL,
      roadmap_item_id INTEGER REFERENCES roadmap_items(id) ON DELETE SET NULL,
      custom_title TEXT,
      topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
      activity TEXT NOT NULL DEFAULT 'learned',
      minutes INTEGER NOT NULL DEFAULT 15,
      note TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL,
      ease REAL NOT NULL DEFAULT 2.5,
      interval_days INTEGER NOT NULL DEFAULT 1,
      repetitions INTEGER NOT NULL DEFAULT 0,
      due_date TEXT NOT NULL,
      times_correct INTEGER NOT NULL DEFAULT 0,
      times_wrong INTEGER NOT NULL DEFAULT 0,
      last_reviewed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS gap_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      what_i_got_wrong TEXT NOT NULL,
      correct_understanding TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'practice',
      created_at TEXT NOT NULL,
      linked_card_id INTEGER REFERENCES cards(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS problem_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      title TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'LeetCode',
      url TEXT DEFAULT '',
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      difficulty TEXT NOT NULL DEFAULT 'easy',
      solved INTEGER NOT NULL DEFAULT 1,
      time_taken_min INTEGER NOT NULL DEFAULT 20,
      needed_hint INTEGER NOT NULL DEFAULT 0,
      date TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT NOT NULL,
      tier_completed TEXT NOT NULL DEFAULT 'none',
      minutes_spent INTEGER NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS mock_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      score INTEGER NOT NULL,
      max_score INTEGER NOT NULL,
      notes TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'wishlist',
      applied_date TEXT,
      referral INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      next_action_date TEXT
    );
    CREATE TABLE IF NOT EXISTS debriefs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      what_was_asked TEXT NOT NULL,
      what_stumped_me TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      daily_minutes_available INTEGER NOT NULL DEFAULT 60,
      weekly_application_target INTEGER NOT NULL DEFAULT 5,
      current_phase TEXT NOT NULL DEFAULT 'foundation',
      theme TEXT NOT NULL DEFAULT 'system',
      pause_start_date TEXT,
      pause_end_date TEXT,
      target_apply_date TEXT,
      target_ready_date TEXT,
      planned_first_item_id INTEGER,
      planned_first_date TEXT,
      letter_to_self TEXT,
      last_backup_at TEXT
    );
    CREATE TABLE IF NOT EXISTS weekly_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      week_start TEXT NOT NULL,
      worked TEXT NOT NULL,
      focus TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing DBs
  const topicCols = sqlite.pragma("table_info(topics)") as { name: string }[];
  if (!topicCols.some((c) => c.name === "order_index")) {
    sqlite.exec(
      "ALTER TABLE topics ADD COLUMN order_index INTEGER NOT NULL DEFAULT 0;"
    );
  }
  if (!topicCols.some((c) => c.name === "is_active")) {
    sqlite.exec(
      "ALTER TABLE topics ADD COLUMN is_active INTEGER NOT NULL DEFAULT 0;"
    );
  }
  if (!topicCols.some((c) => c.name === "prerequisite_ids")) {
    sqlite.exec("ALTER TABLE topics ADD COLUMN prerequisite_ids TEXT;");
  }

  const itemCols = sqlite.pragma("table_info(roadmap_items)") as { name: string }[];
  if (!itemCols.some((c) => c.name === "notes")) {
    sqlite.exec("ALTER TABLE roadmap_items ADD COLUMN notes TEXT;");
  }
  if (!itemCols.some((c) => c.name === "stopped_at")) {
    sqlite.exec("ALTER TABLE roadmap_items ADD COLUMN stopped_at TEXT;");
  }
  if (!itemCols.some((c) => c.name === "deferred_date")) {
    sqlite.exec("ALTER TABLE roadmap_items ADD COLUMN deferred_date TEXT;");
  }

  const settingsCols = sqlite.pragma("table_info(settings)") as { name: string }[];
  if (!settingsCols.some((c) => c.name === "theme")) {
    sqlite.exec(
      "ALTER TABLE settings ADD COLUMN theme TEXT NOT NULL DEFAULT 'system';"
    );
  }
  if (!settingsCols.some((c) => c.name === "pause_start_date")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN pause_start_date TEXT;");
  }
  if (!settingsCols.some((c) => c.name === "pause_end_date")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN pause_end_date TEXT;");
  }
  if (!settingsCols.some((c) => c.name === "target_apply_date")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN target_apply_date TEXT;");
  }
  if (!settingsCols.some((c) => c.name === "target_ready_date")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN target_ready_date TEXT;");
  }
  if (!settingsCols.some((c) => c.name === "planned_first_item_id")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN planned_first_item_id INTEGER;");
  }
  if (!settingsCols.some((c) => c.name === "planned_first_date")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN planned_first_date TEXT;");
  }
  if (!settingsCols.some((c) => c.name === "letter_to_self")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN letter_to_self TEXT;");
  }
  if (!settingsCols.some((c) => c.name === "last_backup_at")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN last_backup_at TEXT;");
  }

  // Ensure default settings row exists
  const [{ value: settingsCount }] = db
    .select({ value: count() })
    .from(settings)
    .all();
  if (settingsCount === 0) {
    db.insert(settings)
      .values({
        dailyMinutesAvailable: 60,
        weeklyApplicationTarget: 5,
        currentPhase: "foundation",
      })
      .run();
  }

  schemaChecked = true;
}

/**
 * Keeps compatibility with existing callers; no longer auto-seeds topics or cards.
 * Default roadmap is empty.
 */
export function ensureSeeded() {
  ensureTablesExist();
}

/**
 * Optional "Start from a template" action during roadmap setup.
 * Only inserts topics if the user explicitly chooses it.
 */
export function applyStarterTemplate() {
  ensureTablesExist();
  const existing = db.select({ name: topics.name }).from(topics).all();
  const existingNames = new Set(existing.map((t) => t.name.toLowerCase()));

  let idx = existing.length;
  for (const t of STARTER_TOPIC_TEMPLATE) {
    if (!existingNames.has(t.name.toLowerCase())) {
      db.insert(topics)
        .values({
          name: t.name,
          category: t.category,
          orderIndex: idx++,
          masteryLevel: 0,
          weight: t.weight,
        })
        .run();
    }
  }
}

/**
 * Resets pre-seeded content if the user wants a clean slate.
 */
export function clearSeededContent() {
  ensureTablesExist();
  sqlite.exec(`
    DELETE FROM cards WHERE source = 'seed';
    DELETE FROM topics WHERE id NOT IN (SELECT DISTINCT topic_id FROM roadmap_items)
      AND id NOT IN (SELECT DISTINCT topic_id FROM cards)
      AND id NOT IN (SELECT DISTINCT topic_id FROM problem_logs)
      AND id NOT IN (SELECT DISTINCT topic_id FROM gap_entries WHERE topic_id IS NOT NULL)
      AND id NOT IN (SELECT DISTINCT topic_id FROM log_entries WHERE topic_id IS NOT NULL);
  `);
}
