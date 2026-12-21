import type { Category } from "@/db/schema";

export interface StarNode {
  id: number;
  name: string;
  category: Category;
  masteryLevel: number;
  isActive: boolean;
  itemsDone: number;
  itemsTotal: number;
  topicPct: number;
  untouched14Days: boolean;
  prerequisiteIds: number[];
  x: number; // normalized 0..1000
  y: number; // normalized 0..640
}

const SUGGESTION_CHAINS: [string, string][] = [
  ["array", "two pointer"],
  ["two pointer", "sliding window"],
  ["array", "hashing"],
  ["array", "binary search"],
  ["recursion", "backtracking"],
  ["backtracking", "dynamic programming"],
  ["tree", "bst"],
  ["bst", "graph"],
  ["heap", "graph"],
  ["java", "collection"],
  ["collection", "concurrency"],
  ["oop", "design pattern"],
  ["dbms", "sql"],
];

export function suggestPrerequisites(
  topics: { id: number; name: string }[]
): [number, number][] {
  const edges: [number, number][] = [];
  for (const [fromKw, toKw] of SUGGESTION_CHAINS) {
    const from = topics.find((t) => t.name.toLowerCase().includes(fromKw));
    const to = topics.find((t) => t.name.toLowerCase().includes(toKw));
    if (from && to && from.id !== to.id) {
      edges.push([from.id, to.id]);
    }
  }
  return edges;
}

const CLUSTER_CENTERS: Record<Category, { cx: number; cy: number }> = {
  DSA: { cx: 340, cy: 290 },
  "CS Fundamentals": { cx: 680, cy: 260 },
  "Dev/Projects": { cx: 380, cy: 490 },
  Career: { cx: 700, cy: 480 },
};

function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/**
 * Computes deterministic force-directed coordinates grouped by category clusters.
 */
export function computeConstellationLayout(
  input: Omit<StarNode, "x" | "y">[]
): StarNode[] {
  const nodes: StarNode[] = input.map((t) => {
    const center = CLUSTER_CENTERS[t.category] ?? { cx: 500, cy: 320 };
    const angle = seededRand(t.id * 13) * Math.PI * 2;
    const radius = 35 + seededRand(t.id * 29) * 120;
    return {
      ...t,
      x: Math.max(80, Math.min(920, center.cx + Math.cos(angle) * radius)),
      y: Math.max(70, Math.min(570, center.cy + Math.sin(angle) * radius)),
    };
  });

  // Gentle repulsion iterations so stars never overlap
  for (let iter = 0; iter < 42; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minDist = 72;
        if (dist < minDist) {
          const push = ((minDist - dist) / dist) * 0.35;
          const ox = dx * push;
          const oy = dy * push;
          a.x = Math.max(70, Math.min(930, a.x - ox));
          a.y = Math.max(60, Math.min(580, a.y - oy));
          b.x = Math.max(70, Math.min(930, b.x + ox));
          b.y = Math.max(60, Math.min(580, b.y + oy));
        }
      }
    }
  }

  return nodes;
}
