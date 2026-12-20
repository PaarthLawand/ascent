import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { logEntries, roadmapItems, topics } from "@/db/schema";
import { desc } from "drizzle-orm";
import {
  LogsHistoryClient,
  type LogHistoryItem,
} from "@/components/LogsHistoryClient";

export const dynamic = "force-dynamic";

export default function LogsPage() {
  ensureTablesExist();
  const rawLogs = db
    .select()
    .from(logEntries)
    .orderBy(desc(logEntries.date), desc(logEntries.id))
    .all();
  const allItems = db.select().from(roadmapItems).all();
  const allTopics = db.select().from(topics).all();

  const itemMap = new Map(allItems.map((i) => [i.id, i.title]));
  const topicMap = new Map(allTopics.map((t) => [t.id, t.name]));

  const items: LogHistoryItem[] = rawLogs.map((l) => ({
    id: l.id,
    date: l.date,
    title:
      (l.roadmapItemId ? itemMap.get(l.roadmapItemId) : null) ||
      l.customTitle ||
      "Study session",
    topicId: l.topicId,
    topicName: l.topicId ? topicMap.get(l.topicId) ?? null : null,
    roadmapItemId: l.roadmapItemId,
    customTitle: l.customTitle,
    activity: l.activity,
    minutes: l.minutes,
    note: l.note,
  }));

  return <LogsHistoryClient initialLogs={items} />;
}
