import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { roadmapItems, topics } from "@/db/schema";
import { asc } from "drizzle-orm";
import {
  RoadmapClient,
  type RoadmapItemDTO,
  type RoadmapTopicDTO,
} from "@/components/RoadmapClient";

export const dynamic = "force-dynamic";

export default function RoadmapPage() {
  ensureTablesExist();
  const allTopics = db
    .select()
    .from(topics)
    .orderBy(asc(topics.orderIndex), asc(topics.id))
    .all() as RoadmapTopicDTO[];

  const allItems = db
    .select()
    .from(roadmapItems)
    .orderBy(asc(roadmapItems.orderIndex), asc(roadmapItems.id))
    .all() as RoadmapItemDTO[];

  return <RoadmapClient initialTopics={allTopics} initialItems={allItems} />;
}
