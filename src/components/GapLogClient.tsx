"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { QuickGapModal } from "./QuickGapModal";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { ListRow } from "./ui/ListRow";
import { useUndoToast } from "./UndoToast";

export interface GapListItem {
  id: number;
  title: string;
  whatIGotWrong: string;
  correctUnderstanding: string;
  source: string;
  createdAt: string;
  topicName: string;
  category: string;
  cardIntervalDays: number;
  cardDueDate: string | null;
  isClosed: boolean;
}

export function GapLogClient({ gaps: initialGaps }: { gaps: GapListItem[] }) {
  const router = useRouter();
  const { showToast } = useUndoToast();
  const [gaps, setGaps] = useState<GapListItem[]>(initialGaps);
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "closed">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gaps.filter((g) => {
      if (sourceFilter !== "all" && g.source !== sourceFilter) return false;
      if (statusFilter === "active" && g.isClosed) return false;
      if (statusFilter === "closed" && !g.isClosed) return false;
      if (
        q &&
        !g.title.toLowerCase().includes(q) &&
        !g.whatIGotWrong.toLowerCase().includes(q) &&
        !g.correctUnderstanding.toLowerCase().includes(q) &&
        !g.topicName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [gaps, sourceFilter, statusFilter, searchQuery]);

  async function handleDelete(g: GapListItem) {
    const backup = { ...g };
    setGaps((prev) => prev.filter((x) => x.id !== g.id));
    await fetch(`/api/gaps/${g.id}`, { method: "DELETE" });
    router.refresh();
    showToast("Gap deleted", async () => {
      const res = await fetch("/api/gaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: backup.title,
          whatIGotWrong: backup.whatIGotWrong,
          correctUnderstanding: backup.correctUnderstanding,
          source: backup.source,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setGaps((prev) => [{ ...backup, id: d.gap.id }, ...prev]);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
            Things that have caught me out
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-0.5 measure">
            Each gap becomes a revision card scheduled at 1, 3, 7, 14, and 30
            days.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/review"
            className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] text-sm font-medium text-[var(--ink)]"
          >
            Review cards
          </Link>
          <Button
            type="button"
            variant="primary"
            onClick={() => setModalOpen(true)}
          >
            Log gap
          </Button>
        </div>
      </header>

      {/* Search + Filters */}
      <div className="space-y-2.5">
        <Input
          type="search"
          placeholder="Search gaps, explanations, or topics"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "practice", "mock", "OA", "interview"] as const).map(
              (src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`min-h-[38px] px-3 rounded-[var(--radius-sm)] text-xs font-medium border transition-colors ${
                    sourceFilter === src
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                      : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)]"
                  }`}
                >
                  {src === "OA"
                    ? "OA"
                    : src.charAt(0).toUpperCase() + src.slice(1)}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(["all", "active", "closed"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs capitalize ${
                  statusFilter === st
                    ? "text-[var(--ink)] font-semibold"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hairline List */}
      {filtered.length === 0 ? (
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-2 measure">
          <p className="text-sm font-medium text-[var(--ink)]">
            No gaps logged in this view yet.
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            When a concept or problem surprises you, tap Log gap to save it
            with a revision card.
          </p>
        </section>
      ) : (
        <div className="border-t border-[var(--hairline)]">
          {filtered.map((g) => (
            <ListRow key={g.id} className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ink)]">
                    {g.title}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {g.topicName}, {g.source}, {g.createdAt.slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs tabular-nums ${
                      g.isClosed
                        ? "text-[var(--mastered-text)] font-medium"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {g.isClosed ? "Closed" : `${g.cardIntervalDays}d interval`}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(g)}
                  >
                    Delete
                  </Button>
                </div>
              </div>

              <div className="space-y-1 text-sm measure">
                <p className="text-[var(--ink-muted)]">
                  What tripped me up: {g.whatIGotWrong}
                </p>
                <p className="text-[var(--ink)]">
                  Takeaway: {g.correctUnderstanding}
                </p>
              </div>
            </ListRow>
          ))}
        </div>
      )}

      <QuickGapModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
