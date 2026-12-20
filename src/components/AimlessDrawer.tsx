"use client";

import Link from "next/link";
import type { WinItem } from "@/lib/stats";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { ListRow } from "./ui/ListRow";

interface AimlessDrawerProps {
  open: boolean;
  onClose: () => void;
  onStartFloor: () => void;
  letterToSelf: string | null;
  totals: {
    problemsSolved: number;
    cardsMastered: number;
    topicsSolid: number;
    gapsClosed: number;
    activeDaysLast30: number;
  };
  recentWins: WinItem[];
}

export function AimlessDrawer({
  open,
  onClose,
  onStartFloor,
  letterToSelf,
  totals,
  recentWins,
}: AimlessDrawerProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Rough day"
      subtitle="On low-energy days, your only job is to keep the floor intact."
    >
      <div className="space-y-5">
        {/* Letter to myself */}
        {letterToSelf && letterToSelf.trim() ? (
          <blockquote className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-4 font-display text-lg text-[var(--ink)] leading-snug whitespace-pre-line measure">
            {letterToSelf}
          </blockquote>
        ) : (
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-4">
            <Link
              href="/settings"
              onClick={onClose}
              className="text-sm text-[var(--primary-text)] hover:underline"
            >
              Write a note to yourself for days like this
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-6 py-3 border-t border-b border-[var(--hairline)]">
          <div>
            <div className="font-display text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {totals.activeDaysLast30}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              Active days (30d)
            </div>
          </div>
          <div>
            <div className="font-display text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {totals.problemsSolved}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              Problems solved
            </div>
          </div>
          <div>
            <div className="font-display text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {totals.cardsMastered}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              Cards mastered
            </div>
          </div>
          <div>
            <div className="font-display text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {totals.topicsSolid}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              Topics solid
            </div>
          </div>
          <div>
            <div className="font-display text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {totals.gapsClosed}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">Gaps closed</div>
          </div>
        </div>

        {recentWins.length > 0 && (
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)] mb-1">
              Recent wins
            </p>
            <div className="border-t border-[var(--hairline)] max-h-40 overflow-y-auto">
              {recentWins.slice(0, 5).map((w) => (
                <ListRow
                  key={w.id}
                  className="flex items-baseline justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--ink)] truncate">
                      {w.title}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">
                      {w.detail}
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                    {w.date}
                  </span>
                </ListRow>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <Button
            type="button"
            variant="primary"
            className="flex-1"
            onClick={() => {
              onClose();
              onStartFloor();
            }}
          >
            Start 15-minute floor
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
