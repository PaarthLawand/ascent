"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListRow } from "./ui/ListRow";

interface SubtopicItem {
  id: number;
  name: string;
  masteryLevel: number;
}

export function SubtopicList({ items }: { items: SubtopicItem[] }) {
  const router = useRouter();
  const [subtopics, setSubtopics] = useState(items);

  if (subtopics.length === 0) return null;

  async function toggleLevel(sub: SubtopicItem) {
    const nextLevel = sub.masteryLevel >= 3 ? 0 : 3;
    setSubtopics((prev) =>
      prev.map((s) => (s.id === sub.id ? { ...s, masteryLevel: nextLevel } : s))
    );
    await fetch(`/api/subtopics/${sub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ masteryLevel: nextLevel }),
    });
    router.refresh();
  }

  return (
    <div className="border-t border-[var(--hairline)]">
      {subtopics.map((sub) => {
        const solid = sub.masteryLevel >= 3;
        return (
          <ListRow key={sub.id}>
            <button
              type="button"
              onClick={() => toggleLevel(sub)}
              className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left"
            >
              <span className="text-sm text-[var(--ink)]">{sub.name}</span>
              <span
                className={`text-xs ${
                  solid ? "text-[var(--mastered-text)] font-medium" : "text-[var(--ink-muted)]"
                }`}
              >
                {solid ? "Solid" : "Mark solid"}
              </span>
            </button>
          </ListRow>
        );
      })}
    </div>
  );
}
