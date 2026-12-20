"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "./ui/Button";
import { Textarea } from "./ui/Input";
import { ListRow } from "./ui/ListRow";

export interface WeeklyReviewDTO {
  id: number;
  weekStart: string;
  worked: string;
  focus: string;
  createdAt: string;
}

export interface WeeklyStatsDTO {
  weekStart: string;
  activeDays: number;
  itemsCompleted: number;
  cardsReviewed: number;
  masteryUpdatedTopics: { id: number; name: string; masteryLevel: number }[];
  untouched14Days: { id: number; name: string }[];
}

export function WeeklyReviewClient({
  stats,
  pastReviews: initialPast,
}: {
  stats: WeeklyStatsDTO;
  pastReviews: WeeklyReviewDTO[];
}) {
  const router = useRouter();
  const [pastReviews, setPastReviews] =
    useState<WeeklyReviewDTO[]>(initialPast);
  const existingThisWeek = pastReviews.find(
    (r) => r.weekStart === stats.weekStart
  );
  const [worked, setWorked] = useState(existingThisWeek?.worked ?? "");
  const [focus, setFocus] = useState(existingThisWeek?.focus ?? "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!worked.trim() && !focus.trim()) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/weekly-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart: stats.weekStart,
          worked: worked.trim(),
          focus: focus.trim(),
        }),
      });
      if (res.ok) {
        const d = await res.json();
        const saved: WeeklyReviewDTO = d.review;
        setPastReviews((prev) => {
          const rest = prev.filter((r) => r.weekStart !== saved.weekStart);
          return [saved, ...rest].sort((a, b) =>
            b.weekStart.localeCompare(a.weekStart)
          );
        });
        setSavedMsg("Weekly review saved. Your focus will show on Today.");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          Back to today
        </Link>
        <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
          Weekly review
        </h1>
        <p className="text-sm text-[var(--ink-muted)] tabular-nums">
          Week of {stats.weekStart}
        </p>
      </header>

      {/* Calm Stats Summary */}
      <section className="grid grid-cols-3 gap-4 py-4 border-t border-b border-[var(--hairline)]">
        <div>
          <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
            {stats.activeDays}
          </div>
          <div className="text-xs text-[var(--ink-muted)]">Active days</div>
        </div>
        <div>
          <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
            {stats.itemsCompleted}
          </div>
          <div className="text-xs text-[var(--ink-muted)]">Items completed</div>
        </div>
        <div>
          <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
            {stats.cardsReviewed}
          </div>
          <div className="text-xs text-[var(--ink-muted)]">Cards reviewed</div>
        </div>
      </section>

      {/* Mastery Updates & Untouched Topics */}
      {(stats.masteryUpdatedTopics.length > 0 ||
        stats.untouched14Days.length > 0) && (
        <section className="space-y-4">
          {stats.masteryUpdatedTopics.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)] mb-1">
                Topics practiced this week
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                {stats.masteryUpdatedTopics
                  .map((t) => `${t.name} (level ${t.masteryLevel})`)
                  .join(", ")}
              </p>
            </div>
          )}

          {stats.untouched14Days.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)] mb-1">
                Untouched in 14+ days
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                {stats.untouched14Days.map((t) => t.name).join(", ")}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Reflection Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-[var(--ink)]">
            What worked this week?
          </span>
          <Textarea
            rows={3}
            value={worked}
            onChange={(e) => setWorked(e.target.value)}
            placeholder="One or two honest lines about what helped."
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-[var(--ink)]">
            What&apos;s my one focus next week?
          </span>
          <Textarea
            rows={2}
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder="One clear focus shown at the top of Today."
          />
        </label>

        {savedMsg && (
          <p className="text-xs text-[var(--ink)] bg-[var(--highlight-soft)] border border-[var(--highlight)] rounded-[var(--radius-sm)] px-3 py-2">
            {savedMsg}
          </p>
        )}

        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Saving..." : "Save weekly review"}
        </Button>
      </form>

      {/* Past Reviews */}
      {pastReviews.length > 0 && (
        <section>
          <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
            Past reviews
          </h2>
          <div className="border-t border-[var(--hairline)]">
            {pastReviews.map((r) => (
              <ListRow key={r.id} className="space-y-1.5">
                <div className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                  Week of {r.weekStart}
                </div>
                {r.worked && (
                  <p className="text-sm text-[var(--ink)] measure">
                    Worked: {r.worked}
                  </p>
                )}
                {r.focus && (
                  <p className="text-sm text-[var(--ink-muted)] measure">
                    Focus: {r.focus}
                  </p>
                )}
              </ListRow>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
