import type { Category, RoadmapItemType } from "@/db/schema";

export interface ParsedRoadmapItem {
  title: string;
  resourceName: string | null;
  type: RoadmapItemType;
  estimatedMinutes: number | null;
}

export interface ParsedRoadmapTopic {
  name: string;
  category: Category;
  items: ParsedRoadmapItem[];
}

const VALID_TYPES = new Set<RoadmapItemType>([
  "learn",
  "practice",
  "project",
  "revise",
]);

function normalizeType(raw?: string): RoadmapItemType {
  const cleaned = (raw ?? "").trim().toLowerCase();
  if (VALID_TYPES.has(cleaned as RoadmapItemType)) {
    return cleaned as RoadmapItemType;
  }
  if (cleaned.includes("prac") || cleaned.includes("prob") || cleaned.includes("lc")) {
    return "practice";
  }
  if (cleaned.includes("proj") || cleaned.includes("build")) {
    return "project";
  }
  if (cleaned.includes("rev")) {
    return "revise";
  }
  return "learn";
}

function normalizeCategory(raw?: string): Category {
  const c = (raw ?? "").trim().toLowerCase();
  if (c.includes("cs") || c.includes("fund") || c.includes("os") || c.includes("dbms")) {
    return "CS Fundamentals";
  }
  if (c.includes("dev") || c.includes("proj")) {
    return "Dev/Projects";
  }
  if (c.includes("career") || c.includes("resume") || c.includes("hr")) {
    return "Career";
  }
  return "DSA";
}

/**
 * Parses either:
 * 1) CSV: topic,item,resource,type
 * 2) Indented outline:
 *    Arrays & Strings
 *      - Sliding window basics | NeetCode | learn | 25m
 *      - Longest Substring Without Repeating | LeetCode | practice | 30m
 */
export function parseBulkRoadmap(input: string): ParsedRoadmapTopic[] {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.replace(/\t/g, "  "))
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) return [];

  // Detect CSV: majority of non-empty lines contain commas and no leading indentation
  const commaLines = lines.filter(
    (l) => !l.startsWith("  ") && !l.trim().startsWith("-") && l.includes(",")
  );
  if (commaLines.length >= Math.max(1, Math.floor(lines.length * 0.6))) {
    const topicMap = new Map<string, ParsedRoadmapTopic>();
    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      if (
        i === 0 &&
        parts[0]?.toLowerCase() === "topic" &&
        parts[1]?.toLowerCase().includes("item")
      ) {
        continue; // skip CSV header
      }
      const topicName = parts[0] || "General";
      const itemTitle = parts[1];
      if (!itemTitle) continue;
      const resourceName = parts[2] || null;
      const itemType = normalizeType(parts[3]);
      const estMin = parts[4] ? parseInt(parts[4], 10) || null : null;

      if (!topicMap.has(topicName)) {
        topicMap.set(topicName, {
          name: topicName,
          category: "DSA",
          items: [],
        });
      }
      topicMap.get(topicName)!.items.push({
        title: itemTitle,
        resourceName,
        type: itemType,
        estimatedMinutes: estMin,
      });
    }
    return Array.from(topicMap.values());
  }

  // Indented outline mode
  const result: ParsedRoadmapTopic[] = [];
  let currentTopic: ParsedRoadmapTopic | null = null;

  for (const rawLine of lines) {
    const isIndented = rawLine.startsWith("  ") || /^\s*[-*•]\s+/.test(rawLine);
    const trimmed = rawLine.trim();

    if (!isIndented || trimmed.startsWith("#")) {
      let cleanTopic = trimmed.replace(/^#+\s*/, "").trim();
      let category: Category = "DSA";
      const catMatch = cleanTopic.match(/\[([^\]]+)\]\s*$/);
      if (catMatch) {
        category = normalizeCategory(catMatch[1]);
        cleanTopic = cleanTopic.slice(0, catMatch.index).trim();
      }
      if (!cleanTopic) continue;
      currentTopic = { name: cleanTopic, category, items: [] };
      result.push(currentTopic);
    } else {
      const cleanItem = trimmed.replace(/^[-*•]\s+/, "").trim();
      if (!cleanItem) continue;
      if (!currentTopic) {
        currentTopic = { name: "General", category: "DSA", items: [] };
        result.push(currentTopic);
      }
      const segments = cleanItem.split("|").map((s) => s.trim());
      const title = segments[0];
      const resourceName = segments[1] || null;
      const itemType = normalizeType(segments[2]);
      const minMatch = segments[3]?.match(/\d+/);
      const estimatedMinutes = minMatch ? parseInt(minMatch[0], 10) : null;

      currentTopic.items.push({
        title,
        resourceName,
        type: itemType,
        estimatedMinutes,
      });
    }
  }

  return result;
}
