"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { SessionRoadmapItem, TodaySessionPlan } from "@/lib/engine/session";
import type { WinItem } from "@/lib/stats";
import { daysBetween } from "@/lib/date";
import { LivingSky, type SkyMilestoneFlag } from "./LivingSky";
import { CardReviewer } from "./CardReviewer";
import { ItemRevisionReviewer } from "./ItemRevisionReviewer";
import { AimlessDrawer } from "./AimlessDrawer";
import { DidItStickModal } from "./DidItStickModal";
import { FocusMode } from "./FocusMode";
import { CompletionMoment } from "./CompletionMoment";
import { PlanTomorrowSheet } from "./PlanTomorrowSheet";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { ListRow } from "./ui/ListRow";
import { useUndoToast } from "./UndoToast";
import { playCompletionTone } from "@/lib/ambientSound";

interface TodaySessionProps {
  greeting: string;
  activeDaysLast30: number;
  loggedMinutesToday: number;
  overallReadinessPct: number;
  nextWaypoint: string | null;
  milestones: SkyMilestoneFlag[];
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
  milestones,
  plan,
  proofTotals,
  recentWins,
}: TodaySessionProps) {
  const router = useRouter();
  const { showToast } = useUndoToast();
  const [selectedTier, setSelectedTier] = useState<
    "floor" | "standard" | "stretch"
  >("floor");
  const [timeBudget, setTimeBudget] = useState<number>(
    plan.dailyMinutesAvailable || 45
  );
  const [customTimeOpen, setCustomTimeOpen] = useState(false);
  const [planTomorrowOpen, setPlanTomorrowOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [note, setNote] = useState("");
  const [sunNudge, setSunNudge] = useState(false);
  const [goldenSweep, setGoldenSweep] = useState(false);
  const [aimlessOpen, setAimlessOpen] = useState(false);
  const [stickItem, setStickItem] = useState<SessionRoadmapItem | null>(null);
  const [focusItem, setFocusItem] = useState<SessionRoadmapItem | null>(null);
  const [cardsReviewedCount, setCardsReviewedCount] = useState(0);
  const [itemsDoneCount, setItemsDoneCount] = useState(0);
  const [completionData, setCompletionData] = useState<{
    minutes: number;
    itemsDone: number;
    cardsReviewed: number;
  } | null>(null);
  const [pendingFocusCompletion, setPendingFocusCompletion] = useState<
    number | null
  >(null);

  // Target date gentle countdown lines
  const countdownLines: string[] = [];
  if (plan.targetApplyDate) {
    const d = daysBetween(plan.today, plan.targetApplyDate);
    if (d > 0) countdownLines.push(`Applications start in ${d} days`);
    else if (d === 0) countdownLines.push("Target to start applying is today");
  }
  if (plan.targetReadyDate) {
    const d = daysBetween(plan.today, plan.targetReadyDate);
    if (d > 0) countdownLines.push(`Job-ready target in ${d} days`);
  }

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
        setSunNudge(true);
        setGoldenSweep(true);
        window.setTimeout(() => setGoldenSweep(false), 1600);
        playCompletionTone();
        setNote("");
        setCompletionData({
          minutes: defaultMins,
          itemsDone: itemsDoneCount,
          cardsReviewed: cardsReviewedCount,
        });
        router.refresh();
      }
    } finally {
      setCompleting(false);
    }
  }

  async function markItemStatus(
    item: SessionRoadmapItem,
    status: "in_progress" | "done",
    elapsedMinutes?: number
  ) {
    await fetch(`/api/roadmap/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (status === "done") {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(14);
        } catch {
          // ignore
        }
      }
      setItemsDoneCount((c) => c + 1);
      if (elapsedMinutes) {
        setPendingFocusCompletion(elapsedMinutes);
      }
      setStickItem(item);
    }
    router.refresh();
  }

  async function handleNotToday(item: SessionRoadmapItem) {
    const previousDeferred = item.deferredDate;
    await fetch(`/api/roadmap/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deferredDate: plan.today }),
    });
    router.refresh();
    showToast("Moved to the end of today's queue", async () => {
      await fetch(`/api/roadmap/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deferredDate: previousDeferred }),
      });
      router.refresh();
    });
  }

  async function handleTakeRestDay() {
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pauseStartDate: plan.today,
        pauseEndDate: plan.today,
      }),
    });
    showToast("Rest day saved. Nothing is due today.");
    router.refresh();
  }

  async function handleEndPause() {
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pauseStartDate: null, pauseEndDate: null }),
    });
    router.refresh();
  }

  async function handleActivateNextTopic(topicId: number, oldTopicId?: number) {
    if (oldTopicId) {
      await fetch(`/api/roadmap/topics/${oldTopicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
    }
    const res = await fetch(`/api/roadmap/topics/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: true }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Pause an active topic first.");
    } else {
      showToast("Topic activated for Today");
    }
    router.refresh();
  }

  async function handleFocusDone(item: SessionRoadmapItem, elapsedMin: number) {
    setFocusItem(null);
    await markItemStatus(item, "done", elapsedMin);
  }

  function handleStickClose() {
    setStickItem(null);
    if (pendingFocusCompletion !== null) {
      setSunNudge(true);
      setCompletionData({
        minutes: pendingFocusCompletion,
        itemsDone: Math.max(1, itemsDoneCount),
        cardsReviewed: cardsReviewedCount,
      });
      setPendingFocusCompletion(null);
    }
  }

  // Empty roadmap & nothing due
  if (
    !plan.hasRoadmap &&
    plan.floor.revisions.length === 0 &&
    plan.floor.cards.length === 0
  ) {
    return (
      <div className="space-y-8">
        <LivingSky
          readinessPct={overallReadinessPct}
          activeDaysLast30={activeDaysLast30}
          loggedMinutesToday={loggedMinutesToday}
          greeting={greeting}
          nextWaypoint={null}
          milestones={milestones}
        />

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

  // Rest day / Pause mode
  if (plan.isPaused) {
    return (
      <div className="space-y-6">
        <LivingSky
          readinessPct={overallReadinessPct}
          activeDaysLast30={activeDaysLast30}
          loggedMinutesToday={loggedMinutesToday}
          greeting={greeting}
          nextWaypoint={null}
          milestones={milestones}
          isComebackMode
        />
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-3">
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            Resting{plan.pauseEndDate ? ` through ${plan.pauseEndDate}` : ""}
          </h2>
          <p className="text-sm text-[var(--ink-muted)] measure">
            Nothing is due while you are paused. Your active-days count stays
            unchanged and revisions shift forward.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleEndPause}
          >
            Resume today
          </Button>
        </section>
      </div>
    );
  }

  // Comeback Mode: soft dawn haze, calm copy
  if (plan.isComebackMode) {
    return (
      <div className="space-y-6">
        <LivingSky
          readinessPct={overallReadinessPct}
          activeDaysLast30={activeDaysLast30}
          loggedMinutesToday={loggedMinutesToday}
          greeting={greeting}
          nextWaypoint={nextWaypoint}
          milestones={milestones}
          isComebackMode
          sunNudge={sunNudge}
        />

        <section className="space-y-2">
          <ItemRevisionReviewer revisions={plan.floor.revisions} hideCount />
          {plan.floor.cards.length > 0 && (
            <CardReviewer cards={plan.floor.cards} hideCount />
          )}

          {plan.floor.items.map((item) => (
            <RoadmapRow
              key={item.id}
              item={item}
              onFocus={setFocusItem}
              onStatus={markItemStatus}
              onNotToday={handleNotToday}
            />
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

        <FocusMode
          item={focusItem}
          onBack={() => {
            setFocusItem(null);
            router.refresh();
          }}
          onDone={handleFocusDone}
        />

        <DidItStickModal
          open={stickItem !== null}
          onClose={handleStickClose}
          item={stickItem}
        />
      </div>
    );
  }

  // Rebuild session items/revisions to fit chosen time budget (3 min per revision, default 30 min per item, max 15% overage)
  const capMinutes = Math.round(timeBudget * 1.15);

  function fitToBudget(
    revs: typeof plan.standard.revisions,
    items: typeof plan.standard.items
  ) {
    let used = 0;
    const fittedRevs: typeof revs = [];
    for (const r of revs) {
      if (used + 3 <= capMinutes || fittedRevs.length === 0) {
        fittedRevs.push(r);
        used += 3;
      }
    }
    const fittedItems: typeof items = [];
    for (const it of items) {
      const est = it.estimatedMinutes ?? 30;
      if (used + est <= capMinutes) {
        fittedItems.push(it);
        used += est;
      }
    }
    return { fittedRevs, fittedItems, used };
  }

  const standardFit = fitToBudget(plan.standard.revisions, plan.allPendingItems);
  const stretchFit = fitToBudget(plan.stretch.revisions, plan.allPendingItems);

  const currentRevisions =
    selectedTier === "floor"
      ? plan.floor.revisions
      : selectedTier === "standard"
      ? standardFit.fittedRevs
      : stretchFit.fittedRevs;
  const currentCards =
    selectedTier === "floor" ? plan.floor.cards : plan.standard.cards;
  const currentItems =
    selectedTier === "floor"
      ? plan.floor.items
      : selectedTier === "standard"
      ? standardFit.fittedItems.length > 0
        ? standardFit.fittedItems
        : plan.standard.items.slice(0, 1)
      : stretchFit.fittedItems.length > 0
      ? stretchFit.fittedItems
      : plan.stretch.items;

  return (
    <div className="space-y-6">
      {goldenSweep && <div aria-hidden="true" className="golden-sweep-overlay" />}
      <LivingSky
        readinessPct={overallReadinessPct}
        activeDaysLast30={activeDaysLast30}
        loggedMinutesToday={loggedMinutesToday}
        greeting={greeting}
        nextWaypoint={nextWaypoint}
        milestones={milestones}
        sunNudge={sunNudge}
      />

      {/* Last week's focus reminder */}
      {plan.lastWeekFocus && (
        <p className="text-sm text-[var(--ink)] border-l-2 border-[var(--primary)] pl-3 measure">
          This week&apos;s focus: {plan.lastWeekFocus}
        </p>
      )}

      {/* Sunday Weekly Review prompt */}
      {plan.isSunday && (
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-[var(--ink)]">
            It is Sunday. Ready for a quick weekly review?
          </p>
          <Link
            href="/weekly-review"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-xs font-semibold shrink-0"
          >
            Weekly review
          </Link>
        </section>
      )}

      {/* Planned first step from yesterday */}
      {plan.plannedFirstItem && (
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-[var(--ink-muted)]">
              Your first step
            </div>
            <div className="text-base font-medium text-[var(--ink)] truncate">
              {plan.plannedFirstItem.title}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => setFocusItem(plan.plannedFirstItem)}
          >
            Start
          </Button>
        </section>
      )}

      {/* Time I have today picker */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-[var(--ink-muted)]">
          Time I have today
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {[20, 45, 90].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setTimeBudget(m);
                setCustomTimeOpen(false);
              }}
              className={`min-h-[44px] px-3 rounded-[var(--radius-sm)] text-xs font-medium tabular-nums border transition-transform active:scale-[0.98] ${
                !customTimeOpen && timeBudget === m
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                  : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)]"
              }`}
            >
              {m} min
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomTimeOpen(true)}
            className={`min-h-[44px] px-3 rounded-[var(--radius-sm)] text-xs font-medium border transition-transform active:scale-[0.98] ${
              customTimeOpen
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)]"
            }`}
          >
            Custom
          </button>
          {customTimeOpen && (
            <input
              type="number"
              inputMode="numeric"
              min={10}
              max={300}
              value={timeBudget}
              onChange={(e) => setTimeBudget(Math.max(10, Number(e.target.value) || 20))}
              aria-label="Custom minutes today"
              className="w-20 min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-2 text-xs text-[var(--ink)] tabular-nums"
            />
          )}
        </div>
      </div>

      {countdownLines.length > 0 && (
        <p className="text-xs text-[var(--ink-muted)] tabular-nums">
          {countdownLines.join(", ")}
        </p>
      )}

      {/* Gentle suggestion when an active topic is finished */}
      {plan.completedActiveTopic && plan.suggestedNextTopic && (
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[var(--ink)] measure">
            All items in {plan.completedActiveTopic.name} are done. Consider
            activating {plan.suggestedNextTopic.name} next.
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              handleActivateNextTopic(
                plan.suggestedNextTopic!.id,
                plan.completedActiveTopic!.id
              )
            }
          >
            Activate {plan.suggestedNextTopic.name}
          </Button>
        </section>
      )}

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
            <CardReviewer
              cards={currentCards}
              onCardGraded={() => setCardsReviewedCount((c) => c + 1)}
            />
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
                  onFocus={setFocusItem}
                  onStatus={markItemStatus}
                  onNotToday={handleNotToday}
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
              onFocus={setFocusItem}
              onStatus={markItemStatus}
              onNotToday={handleNotToday}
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

      <div className="pt-2 flex flex-wrap items-center gap-6">
        <button
          type="button"
          onClick={() => setAimlessOpen(true)}
          className="min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-4 hover:underline"
        >
          Rough day
        </button>

        <button
          type="button"
          onClick={() => setPlanTomorrowOpen(true)}
          className="min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-4 hover:underline"
        >
          Plan tomorrow
        </button>

        <button
          type="button"
          onClick={handleTakeRestDay}
          className="min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-4 hover:underline"
        >
          Take a rest day
        </button>

        <Link
          href="/weekly-review"
          className="min-h-[44px] inline-flex items-center text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-4 hover:underline"
        >
          Weekly review
        </Link>
      </div>

      <AimlessDrawer
        open={aimlessOpen}
        onClose={() => setAimlessOpen(false)}
        onStartFloor={() => setSelectedTier("floor")}
        letterToSelf={plan.letterToSelf}
        totals={proofTotals}
        recentWins={recentWins}
      />

      <PlanTomorrowSheet
        open={planTomorrowOpen}
        onClose={() => setPlanTomorrowOpen(false)}
        today={plan.today}
        items={plan.allPendingItems}
      />

      <FocusMode
        item={focusItem}
        onBack={() => {
          setFocusItem(null);
          router.refresh();
        }}
        onDone={handleFocusDone}
      />

      <DidItStickModal
        open={stickItem !== null}
        onClose={handleStickClose}
        item={stickItem}
      />

      <CompletionMoment
        open={completionData !== null}
        onClose={() => {
          setCompletionData(null);
          if (plan.allPendingItems.length > 0) {
            setPlanTomorrowOpen(true);
          }
        }}
        minutes={completionData?.minutes ?? 15}
        itemsDone={completionData?.itemsDone ?? 0}
        cardsReviewed={completionData?.cardsReviewed ?? 0}
      />
    </div>
  );
}

function RoadmapRow({
  item,
  onFocus,
  onStatus,
  onNotToday,
}: {
  item: SessionRoadmapItem;
  onFocus?: (item: SessionRoadmapItem) => void;
  onStatus: (item: SessionRoadmapItem, status: "in_progress" | "done") => void;
  onNotToday?: (item: SessionRoadmapItem) => void;
}) {
  const metaParts = [
    item.topicName,
    item.type,
    item.estimatedMinutes ? `${item.estimatedMinutes} min` : null,
  ].filter(Boolean);

  return (
    <ListRow className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        {onFocus ? (
          <button
            type="button"
            onClick={() => onFocus(item)}
            className="text-left text-base font-medium text-[var(--ink)] hover:text-[var(--primary-text)] transition-colors"
          >
            {item.title}
          </button>
        ) : (
          <div className="text-base font-medium text-[var(--ink)]">
            {item.title}
          </div>
        )}
        <div className="text-xs text-[var(--ink-muted)]">
          {metaParts.join(", ")}
        </div>
        {item.stoppedAt && item.status === "in_progress" && (
          <div className="text-xs text-[var(--ink)]">
            Stopped at: {item.stoppedAt}
          </div>
        )}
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

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onNotToday && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onNotToday(item)}
          >
            Not today
          </Button>
        )}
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
