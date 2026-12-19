"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { SessionRoadmapItem, TodaySessionPlan } from "@/lib/engine/session";
import type { WinItem } from "@/lib/stats";
import { RidgeProfile } from "./RidgeProfile";
import { CardReviewer } from "./CardReviewer";
import { ItemRevisionReviewer } from "./ItemRevisionReviewer";
import { AimlessDrawer } from "./AimlessDrawer";
import { DidItStickModal } from "./DidItStickModal";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { ListRow } from "./ui/ListRow";

interface TodaySessionProps {
  greeting: string;
  activeDaysLast30: number;
  loggedMinutesToday: number;
  overallReadinessPct: number;
  nextWaypoint: string | null;
  plan: TodaySessionPlan;
  proofTotals: {
    problemsSolved: number;
    cardsMastered: number;
    topicsSolid: number;
    gapsClosed: number;
    activeDaysLast30: number;
  };
  recentWins: WinItem[];
}

export function TodaySession({
  greeting,
  activeDaysLast30,
  loggedMinutesToday,
  overallReadinessPct,
  nextWaypoint,
  plan,
  proofTotals,
  recentWins,
}: TodaySessionProps) {
  const router = useRouter();
  const [selectedTier, setSelectedTier] = useState<
    "floor" | "standard" | "stretch"
  >("floor");
  const [completing, setCompleting] = useState(false);
  const [note, setNote] = useState("");
  const [completedTierNow, setCompletedTierNow] = useState<
    "none" | "floor" | "standard" | "stretch"
  >(plan.todayCompletedTier);
  const [aimlessOpen, setAimlessOpen] = useState(false);
  const [stickItem, setStickItem] = useState<SessionRoadmapItem | null>(null);

  async function completeTier(tier: "floor" | "standard" | "stretch") {
    setCompleting(true);
    const defaultMins = tier === "floor" ? 15 : tier === "standard" ? 45 : 75;
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tierCompleted: tier,
          minutesSpent: defaultMins,
          note,
        }),
      });
      if (res.ok) {
        setCompletedTierNow(tier);
        setNote("");
        router.refresh();
      }
    } finally {
      setCompleting(false);
    }
  }

  async function markItemStatus(
    item: SessionRoadmapItem,
    status: "in_progress" | "done"
  ) {
    await fetch(`/api/roadmap/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (status === "done") {
      setStickItem(item);
    }
    router.refresh();
  }

  // Empty roadmap & nothing due
  if (
    !plan.hasRoadmap &&
    plan.floor.revisions.length === 0 &&
    plan.floor.cards.length === 0
  ) {
    return (
      <div className="space-y-8">
        <header className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-5 space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
            {greeting}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] tabular-nums">
            {activeDaysLast30} active days in the last 30
          </p>
        </header>

        <RidgeProfile altitudePct={overallReadinessPct} nextWaypoint={null} />

        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-4">
          <div className="space-y-1.5 measure">
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              Set up your roadmap
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Add your own topics and study items, import an outline, or start
              from a light topic template.
            </p>
          </div>
          <Link
            href="/roadmap"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-sm font-semibold hover:opacity-90 transition-colors"
          >
            Open roadmap
          </Link>
        </section>
      </div>
    );
  }

  // Comeback Mode: calm 15-minute restart, softened highlight accent
  if (plan.isComebackMode) {
    return (
      <div className="space-y-6">
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] border-l-4 border-l-[var(--highlight-calm)] p-6 space-y-1.5">
          <h1 className="text-2xl font-semibold text-[var(--ink)]">
            Welcome back. Here is a 15-minute restart.
          </h1>
          <p className="text-sm text-[var(--ink-muted)] measure">
            Start with one light step. Completing it marks today active.
          </p>
        </section>

        <section className="space-y-2">
          <ItemRevisionReviewer revisions={plan.floor.revisions} hideCount />
          {plan.floor.cards.length > 0 && (
            <CardReviewer cards={plan.floor.cards} hideCount />
          )}

          {plan.floor.items.map((item) => (
            <RoadmapRow key={item.id} item={item} onStatus={markItemStatus} />
          ))}
        </section>

        <div className="space-y-3 pt-2">
          <Input
            type="text"
            placeholder="Optional session note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            className="w-full"
            disabled={completing}
            onClick={() => completeTier("floor")}
          >
            {completing ? "Saving..." : "Start 15-minute restart"}
          </Button>
        </div>

        <DidItStickModal
          open={stickItem !== null}
          onClose={() => setStickItem(null)}
          item={stickItem}
        />
      </div>
    );
  }

  const currentRevisions =
    selectedTier === "floor"
      ? plan.floor.revisions
      : plan.standard.revisions;
  const currentCards =
    selectedTier === "floor" ? plan.floor.cards : plan.standard.cards;
  const currentItems =
    selectedTier === "floor"
      ? plan.floor.items
      : selectedTier === "standard"
      ? plan.standard.items
      : plan.stretch.items;

  return (
    <div className="space-y-7">
      {/* Today Header Block (surface + one bold Sunrise accent bar) */}
      <header className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-5 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
            {greeting}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] tabular-nums">
            {activeDaysLast30} active days in the last 30
            {loggedMinutesToday > 0
              ? `, ${loggedMinutesToday} minutes logged today`
              : ""}
            {completedTierNow !== "none"
              ? `, ${completedTierNow} session logged`
              : ""}
          </p>
        </div>
        {(completedTierNow !== "none" || loggedMinutesToday > 0) && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--highlight)] text-[var(--ink-on-accent)] text-xs font-semibold shrink-0">
            Active today
          </span>
        )}
      </header>

      {/* Ridge Profile */}
      <RidgeProfile
        altitudePct={overallReadinessPct}
        nextWaypoint={nextWaypoint}
      />

      {/* Empty items helper when topics exist */}
      {plan.stretch.items.length === 0 &&
        plan.standard.revisions.length === 0 &&
        plan.standard.cards.length === 0 && (
          <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-5 space-y-3">
            <p className="text-sm text-[var(--ink)] measure">
              Your topics are ready. Add your first study items on the roadmap
              so today can schedule them.
            </p>
            <Link
              href="/roadmap"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-sm font-semibold"
            >
              Add roadmap items
            </Link>
          </section>
        )}

      {/* Segmented Control for Tiers */}
      <SegmentedControl
        ariaLabel="Session tier"
        value={selectedTier}
        onChange={setSelectedTier}
        options={[
          {
            value: "floor",
            label: "Floor",
            hint: "15 to 20 min",
          },
          {
            value: "standard",
            label: "Standard",
            hint: "45 to 60 min",
          },
          {
            value: "stretch",
            label: "Stretch",
            hint: "75 to 90 min",
          },
        ]}
      />

      {/* Session List */}
      <div className="space-y-6">
        {currentRevisions.length > 0 && (
          <section>
            <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
              Due for revision
            </h2>
            <ItemRevisionReviewer revisions={currentRevisions} />
          </section>
        )}

        {currentCards.length > 0 && (
          <section>
            <div className="flex items-baseline justify-between mb-1">
              <h2 className="text-base font-semibold text-[var(--ink)]">
                Recall cards
              </h2>
              <Link
                href="/review"
                className="text-xs text-[var(--primary-text)] hover:underline min-h-[44px] inline-flex items-center"
              >
                Open full review
              </Link>
            </div>
            <CardReviewer cards={currentCards} />
          </section>
        )}

        <section>
          <div className="flex items-baseline justify-between mb-1">
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Next on your roadmap
            </h2>
            <Link
              href="/roadmap"
              className="text-xs text-[var(--primary-text)] hover:underline min-h-[44px] inline-flex items-center"
            >
              Edit roadmap
            </Link>
          </div>

          {currentItems.length === 0 ? (
            <ListRow>
              <p className="text-sm text-[var(--ink-muted)]">
                No pending items on your roadmap.
              </p>
            </ListRow>
          ) : (
            <div>
              {currentItems.map((item) => (
                <RoadmapRow
                  key={item.id}
                  item={item}
                  onStatus={markItemStatus}
                />
              ))}
            </div>
          )}
        </section>

        {selectedTier === "stretch" && plan.stretch.projectItem && (
          <section>
            <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
              Project block
            </h2>
            <RoadmapRow
              item={plan.stretch.projectItem}
              onStatus={markItemStatus}
            />
          </section>
        )}

        {/* Log Session */}
        <section className="space-y-3 pt-2">
          <Input
            type="text"
            placeholder="Optional session note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            className="w-full"
            disabled={completing}
            onClick={() => completeTier(selectedTier)}
          >
            {completing ? "Saving..." : "Log session"}
          </Button>
        </section>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => setAimlessOpen(true)}
          className="min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-4 hover:underline"
        >
          Feeling aimless? Open Proof Wall
        </button>
      </div>

      <AimlessDrawer
        open={aimlessOpen}
        onClose={() => setAimlessOpen(false)}
        onStartFloor={() => setSelectedTier("floor")}
        totals={proofTotals}
        recentWins={recentWins}
      />

      <DidItStickModal
        open={stickItem !== null}
        onClose={() => setStickItem(null)}
        item={stickItem}
      />
    </div>
  );
}

function RoadmapRow({
  item,
  onStatus,
}: {
  item: SessionRoadmapItem;
  onStatus: (item: SessionRoadmapItem, status: "in_progress" | "done") => void;
}) {
  const metaParts = [
    item.topicName,
    item.type,
    item.estimatedMinutes ? `${item.estimatedMinutes} min` : null,
  ].filter(Boolean);

  return (
    <ListRow className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        <div className="text-base font-medium text-[var(--ink)]">
          {item.title}
        </div>
        <div className="text-xs text-[var(--ink-muted)]">
          {metaParts.join(", ")}
        </div>
        {item.resourceName && (
          <div className="text-xs text-[var(--primary-text)] pt-0.5">
            {item.resourceUrl ? (
              <a
                href={item.resourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                {item.resourceName}
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span>{item.resourceName}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Button
          type="button"
          size="sm"
          variant={item.status === "in_progress" ? "attention" : "secondary"}
          onClick={() => onStatus(item, "in_progress")}
        >
          {item.status === "in_progress" ? "In progress" : "Start"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="mastered"
          onClick={() => onStatus(item, "done")}
        >
          Mark done
        </Button>
      </div>
    </ListRow>
  );
}
