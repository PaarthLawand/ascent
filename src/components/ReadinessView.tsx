"use client";

import { useState } from "react";
import Link from "next/link";
import { MountainRange, type PeakTopic } from "./MountainRange";
import { SegmentedControl } from "./ui/SegmentedControl";
import { ListRow } from "./ui/ListRow";
import type { Category } from "@/db/schema";

interface CategorySummary {
  category: Category;
  readinessPct: number;
  topicCount: number;
  solidCount: number;
  itemsDone: number;
  itemsTotal: number;
}

interface TopicSummary extends PeakTopic {
  category: Category;
  label: string;
}

export function ReadinessView({
  overallPct,
  categories,
  topics,
  weakIds,
}: {
  overallPct: number;
  categories: CategorySummary[];
  topics: TopicSummary[];
  weakIds: number[];
}) {
  const [view, setView] = useState<"map" | "list">("map");
  const weakSet = new Set(weakIds);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--ink)]">
          Readiness map
        </h1>
        <p className="text-sm text-[var(--ink-muted)] tabular-nums">
          {overallPct}% overall readiness across {topics.length} topics
        </p>
      </header>

      <SegmentedControl
        ariaLabel="Readiness view"
        value={view}
        onChange={setView}
        options={[
          { value: "map", label: "Map" },
          { value: "list", label: "List" },
        ]}
      />

      {view === "map" && <MountainRange topics={topics} weakIds={weakSet} />}

      {/* Category summary */}
      <section>
        <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
          By category
        </h2>
        <div className="border-t border-[var(--hairline)]">
          {categories
            .filter((c) => c.topicCount > 0)
            .map((cat) => (
              <ListRow
                key={cat.category}
                className="flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {cat.category}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {cat.itemsDone} of {cat.itemsTotal} items done,{" "}
                    {cat.solidCount} solid
                  </div>
                </div>
                <span className="font-display text-lg font-semibold text-[var(--ink)] tabular-nums">
                  {cat.readinessPct}%
                </span>
              </ListRow>
            ))}
        </div>
      </section>

      {/* Topics by Category */}
      <section className="space-y-6">
        {categories.map((cat) => {
          const catTopics = topics.filter((t) => t.category === cat.category);
          if (catTopics.length === 0) return null;
          return (
            <div key={cat.category}>
              <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
                {cat.category}
              </h2>
              <div className="border-t border-[var(--hairline)]">
                {catTopics.map((topic) => {
                  const needsAttention = weakSet.has(topic.id);
                  return (
                    <ListRow key={topic.id}>
                      <Link
                        href={`/readiness/${topic.id}`}
                        className="min-h-[44px] flex items-center justify-between gap-4 group"
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-sm sm:text-base font-medium text-[var(--ink)] group-hover:text-[var(--primary-text)] truncate ${
                              needsAttention
                                ? "underline decoration-[var(--attention)] decoration-2 underline-offset-4"
                                : ""
                            }`}
                          >
                            {topic.name}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                            Level {topic.masteryLevel} ({topic.label}),{" "}
                            {topic.itemsDone} of {topic.itemsTotal} items
                            {needsAttention ? ", needs attention" : ""}
                          </div>
                        </div>

                        <span className="text-sm font-medium text-[var(--ink)] tabular-nums shrink-0">
                          {topic.topicPct}%
                        </span>
                      </Link>
                    </ListRow>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
