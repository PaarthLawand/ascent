import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "data");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, "ascent.db");
export const BACKUPS_DIR = path.join(DATA_DIR, "backups");
const MARKER_PATH = path.join(DATA_DIR, ".volume-marker");

const globalForDb = globalThis as unknown as {
  sqlite?: Database.Database;
  dbBootChecked?: boolean;
  showVolumeWarning?: boolean;
};

const sqlite = globalForDb.sqlite ?? new Database(DB_PATH);

if (process.env.NODE_ENV !== "production") {
  globalForDb.sqlite = sqlite;
}

sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

// Startup diagnostics & volume persistence marker check
if (!globalForDb.dbBootChecked) {
  globalForDb.dbBootChecked = true;
  let hasData = false;
  try {
    const row = sqlite
      .prepare(
        "SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name='topics'"
      )
      .get() as { count: number } | undefined;
    if (row && row.count > 0) {
      const topicCount = sqlite
        .prepare("SELECT COUNT(*) as count FROM topics")
        .get() as { count: number };
      const logCount = sqlite
        .prepare("SELECT COUNT(*) as count FROM log_entries")
        .get() as { count: number };
      hasData = topicCount.count > 0 || logCount.count > 0;
    }
  } catch {
    hasData = false;
  }

  const markerExisted = fs.existsSync(MARKER_PATH);
  try {
    if (!markerExisted) {
      fs.writeFileSync(
        MARKER_PATH,
        JSON.stringify({ createdAt: new Date().toISOString() }),
        "utf8"
      );
    }
  } catch {
    // ignore read-only FS errors
  }

  // Flag warning when DB is empty on boot in production and no prior marker existed
  globalForDb.showVolumeWarning =
    process.env.NODE_ENV === "production" && !hasData && !markerExisted;

  console.log(
    `[Ascent DB] Using ${DB_PATH} (hasData=${hasData}, markerExisted=${markerExisted})`
  );
  if (globalForDb.showVolumeWarning) {
    console.warn(
      "[Ascent DB] Data may not survive a redeploy. Check your volume mount at DATA_DIR."
    );
  }

  // WAL checkpointing on graceful shutdown so the .db file is complete when copied
  const checkpoint = () => {
    try {
      sqlite.pragma("wal_checkpoint(TRUNCATE)");
    } catch {
      // ignore if already closed
    }
  };
  process.once("SIGTERM", () => {
    checkpoint();
    process.exit(0);
  });
  process.once("SIGINT", () => {
    checkpoint();
    process.exit(0);
  });
  process.once("beforeExit", checkpoint);
}

export function shouldShowVolumeWarning(): boolean {
  return Boolean(globalForDb.showVolumeWarning);
}

/**
 * Creates a timestamped SQLite safety snapshot inside DATA_DIR/backups,
 * keeping only the 5 most recent snapshots.
 */
export function createSafetySnapshot(reason: string): string | null {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) {
      fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    }
    sqlite.pragma("wal_checkpoint(FULL)");
    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .replace("T", "_")
      .slice(0, 19);
    const filename = `ascent-${stamp}-${reason}.db`;
    const dest = path.join(BACKUPS_DIR, filename);
    fs.copyFileSync(DB_PATH, dest);

    // Keep only the last 5 snapshots
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.startsWith("ascent-") && f.endsWith(".db"))
      .sort()
      .reverse();
    for (const oldFile of files.slice(5)) {
      fs.unlinkSync(path.join(BACKUPS_DIR, oldFile));
    }
    console.log(`[Ascent DB] Safety snapshot saved: ${dest}`);
    return dest;
  } catch (err) {
    console.error("[Ascent DB] Failed to create safety snapshot:", err);
    return null;
  }
}

export const db = drizzle(sqlite, { schema });
export { sqlite };
