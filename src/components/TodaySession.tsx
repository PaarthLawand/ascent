"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BookOpen, Code2, Wrench, RotateCcw } from "lucide-react";
import type { SessionRoadmapItem, TodaySessionPlan } from "@/lib/engine/session";
import type { WinItem } from "@/lib/stats";
import { daysBetween } from "@/lib/date";
import { ActiveDots30 } from "./ActiveDots30";
import { Sparkline8W } from "./Sparkline8W";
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
  activeDatesArray: string[];
  last30Dates: string[];
  sparkline8W: number[];
  itemsDoneThisWeek: number;
  cardsDueCount: number;
  loggedMinutesToday: number;
  overallReadinessPct: number;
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

function getTypeIcon(type: string) {
  if (type === "practice") return Code2;
  if (type === "project") return Wrench;
  if (type === "revise") return RotateCcw;
  return BookOpen;
}

export function TodaySession({
  greeting,
  activeDatesArray,
  last30Dates,
  sparkline8W,
  itemsDoneThisWeek,
  cardsDueCount,
  loggedMinutesToday,
  overallReadinessPct,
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
  const [flare, setFlare] = useState(false);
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

  const activeDateSet = new Set(activeDatesArray);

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
        setFlare(true);
        window.setTimeout(() => setFlare(false), 1250);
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
      setItemsDoneCount((c) => c + 1);
      if (elapsedMinutes) setPendingFocusCompletion(elapsedMinutes);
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

  async function handleFocusDone(item: SessionRoadmapItem, elapsedMin: number) {
    setFocusItem(null);
    await markItemStatus(item, "done", elapsedMin);
  }

  function handleStickClose() {
    setStickItem(null);
    if (pendingFocusCompletion !== null) {
      setFlare(true);
      window.setTimeout(() => setFlare(false), 1250);
      setCompletionData({
        minutes: pendingFocusCompletion,
        itemsDone: Math.max(1, itemsDoneCount),
        cardsReviewed: cardsReviewedCount,
      });
      setPendingFocusCompletion(null);
    }
  }

  // Fit to chosen time budget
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
    return { fittedRevs, fittedItems };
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

  // Primary "Your first step" item
  const firstStep = plan.plannedFirstItem ?? currentItems[0] ?? null;

  // Empty state
  if (
    !plan.hasRoadmap &&
    plan.floor.revisions.length === 0 &&
    plan.floor.cards.length === 0
  ) {
    return (
      <div className="space-y-8 ritual-fade">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="font-display text-[28px] font-semibold text-[var(--text)]">
            {greeting}
          </h1>
          <ActiveDots30 activeDates={activeDateSet} allDates={last30Dates} />
        </header>

        <section className="flex items-end gap-4">
          <span className="font-display text-[72px] font-semibold leading-none text-[var(--text)] tabular-nums">
            0%
          </span>
          <span className="text-[15px] text-[var(--muted)] pb-2">ready</span>
        </section>

        <section className="rounded-[var(--radius-lg)] bg-[var(--raised)] border border-[var(--line)] p-6 space-y-4">
          <h2 className="font-display text-[22px] font-semibold text-[var(--text)]">
            Set up your roadmap
          </h2>
          <p className="text-[15px] text-[var(--muted)] measure">
            Add your own topics and study items, import an outline, or start
            from a light topic template.
          </p>
          <Link
            href="/roadmap"
            className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-[15px] font-semibold"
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
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="font-display text-[28px] font-semibold text-[var(--text)]">
            {greeting}
          </h1>
          <ActiveDots30 activeDates={activeDateSet} allDates={last30Dates} />
        </header>
        <section className="rounded-[var(--radius-lg)] bg-[var(--raised)] border border-[var(--line)] p-6 space-y-3">
          <h2 className="font-display text-[22px] font-semibold text-[var(--text)]">
            Resting{plan.pauseEndDate ? ` through ${plan.pauseEndDate}` : ""}
          </h2>
          <p className="text-[15px] text-[var(--muted)] measure">
            Nothing is due while you are paused. Your active days stay unchanged
            and revisions shift forward.
          </p>
          <Button type="button" variant="secondary" onClick={handleEndPause}>
            Resume today
          </Button>
        </section>
      </div>
    );
  }

  // Comeback mode
  if (plan.isComebackMode) {
    return (
      <div className="space-y-6 ritual-fade">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] font-semibold text-[var(--text)]">
            Welcome back
          </h1>
          <p className="text-[15px] text-[var(--muted)]">
            Here is a 15-minute restart.
          </p>
        </header>

        {firstStep && (
          <section className="rounded-[var(--radius-lg)] bg-[var(--raised)] border border-[var(--line)] p-6 space-y-3">
            <div className="text-[12px] text-[var(--muted)]">Your first step</div>
            <h2 className="font-display text-[28px] font-semibold text-[var(--text)] leading-tight">
              {firstStep.title}
            </h2>
            <p className="text-[14px] text-[var(--muted)]">
              {firstStep.topicName}
              {firstStep.estimatedMinutes ? `, ${firstStep.estimatedMinutes} min` : ""}
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => setFocusItem(firstStep)}
            >
              Start
            </Button>
          </section>
        )}

        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={completing}
          onClick={() => completeTier("floor")}
        >
          Complete 15-minute restart
        </Button>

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

  return (
    <div className="space-y-8">
      {flare && <div aria-hidden="true" className="session-flare-overlay" />}

      {/* Header: greeting left, 30 active dots right */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-semibold text-[var(--text)] leading-tight">
            {greeting}
          </h1>
          {loggedMinutesToday > 0 && (
            <p className="text-[14px] text-[var(--muted)] tabular-nums mt-0.5">
              {loggedMinutesToday} min logged today
            </p>
          )}
        </div>
        <ActiveDots30 activeDates={activeDateSet} allDates={last30Dates} />
      </header>

      {/* 72px Readiness Readout + 8-week sparkline + 2 quiet readouts */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-[var(--line)]">
        <div className="flex items-end gap-4">
          <div>
            <span className="font-display text-[72px] font-semibold leading-none text-[var(--text)] tabular-nums">
              {overallReadinessPct}%
            </span>
          </div>
          <div className="pb-2 space-y-1.5">
            <div className="text-[14px] text-[var(--muted)]">ready</div>
            <Sparkline8W values={sparkline8W} />
          </div>
        </div>

        <div className="flex items-center gap-6 pb-2">
          <div>
            <div className="font-display text-[22px] font-semibold text-[var(--text)] tabular-nums leading-none">
              {itemsDoneThisWeek}
            </div>
            <div className="text-[12px] text-[var(--muted)] mt-1">
              done this week
            </div>
          </div>
          <div>
            <div className="font-display text-[22px] font-semibold text-[var(--text)] tabular-nums leading-none">
              {cardsDueCount}
            </div>
            <div className="text-[12px] text-[var(--muted)] mt-1">
              cards due
            </div>
          </div>
        </div>
      </section>

      {/* Last week's focus or Sunday prompt */}
      {plan.lastWeekFocus && (
        <p className="text-[14px] text-[var(--text)] border-l-2 border-[var(--primary)] pl-3 measure">
          This week&apos;s focus: {plan.lastWeekFocus}
        </p>
      )}

      {plan.isSunday && (
        <section className="rounded-[var(--radius-lg)] bg-[var(--raised)] border border-[var(--line)] p-4 flex items-center justify-between gap-4">
          <p className="text-[14px] text-[var(--text)]">
            It is Sunday. Take two minutes for your weekly review.
          </p>
          <Link
            href="/weekly-review"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-[14px] font-semibold shrink-0"
          >
            Weekly review
          </Link>
        </section>
      )}

      {/* Your First Step Panel */}
      {firstStep && (
        <section className="rounded-[var(--radius-lg)] bg-[var(--raised)] border border-[var(--line)] p-6 space-y-4">
          <div className="text-[12px] text-[var(--muted)]">Your first step</div>
          <div className="space-y-1">
            <h2 className="font-display text-[28px] font-semibold text-[var(--text)] leading-tight">
              {firstStep.title}
            </h2>
            <p className="text-[14px] text-[var(--muted)] tabular-nums">
              {firstStep.topicName}
              {firstStep.estimatedMinutes
                ? `, ${firstStep.estimatedMinutes} min`
                : ""}
              {firstStep.stoppedAt ? `, stopped at ${firstStep.stoppedAt}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => setFocusItem(firstStep)}
            >
              Start
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => handleNotToday(firstStep)}
            >
              Not today
            </Button>
          </div>
        </section>
      )}

      {/* Tier Segmented Control + Time Chips */}
      <div className="space-y-3">
        <SegmentedControl
          ariaLabel="Session tier"
          value={selectedTier}
          onChange={setSelectedTier}
          options={[
            { value: "floor", label: "Floor", hint: "15 to 20 min" },
            { value: "standard", label: "Standard", hint: "45 to 60 min" },
            { value: "stretch", label: "Stretch", hint: "75 to 90 min" },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          {[20, 45, 90].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setTimeBudget(m);
                setCustomTimeOpen(false);
              }}
              className={`min-h-[44px] px-3 rounded-[var(--radius-sm)] text-[14px] tabular-nums border transition-colors ${
                !customTimeOpen && timeBudget === m
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                  : "border-[var(--line)] bg-[var(--raised)] text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {m} min
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomTimeOpen(true)}
            className={`min-h-[44px] px-3 rounded-[var(--radius-sm)] text-[14px] border transition-colors ${
              customTimeOpen
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                : "border-[var(--line)] bg-[var(--raised)] text-[var(--muted)] hover:text-[var(--text)]"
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
              onChange={(e) =>
                setTimeBudget(Math.max(10, Number(e.target.value) || 20))
              }
              aria-label="Custom minutes"
              className="w-20 min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--raised)] border border-[var(--line)] px-3 text-[15px] text-[var(--text)] tabular-nums"
            />
          )}
        </div>
      </div>

      {/* Due Revisions & Cards */}
      {currentRevisions.length > 0 && (
        <section>
          <h2 className="text-[17px] font-semibold text-[var(--text)] mb-2">
            Due for revision
          </h2>
          <ItemRevisionReviewer revisions={currentRevisions} />
        </section>
      )}

      {currentCards.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[17px] font-semibold text-[var(--text)]">
              Recall cards
            </h2>
            <Link
              href="/review"
              className="text-[14px] text-[var(--primary-text)] hover:underline min-h-[44px] inline-flex items-center"
            >
              Full review
            </Link>
          </div>
          <CardReviewer
            cards={currentCards}
            onCardGraded={() => setCardsReviewedCount((c) => c + 1)}
          />
        </section>
      )}

      {/* 56px Hairline Session List */}
      <section>
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-[17px] font-semibold text-[var(--text)]">
            Today&apos;s session
          </h2>
          <Link
            href="/roadmap"
            className="text-[14px] text-[var(--primary-text)] hover:underline min-h-[44px] inline-flex items-center"
          >
            Edit roadmap
          </Link>
        </div>

        <div className="border-t border-[var(--line)]">
          {currentItems.length === 0 ? (
            <ListRow>
              <p className="text-[14px] text-[var(--muted)]">
                No pending items on your roadmap.
              </p>
            </ListRow>
          ) : (
            currentItems.map((item) => {
              const Icon = getTypeIcon(item.type);
              return (
                <ListRow
                  key={item.id}
                  className="flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setFocusItem(item)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <Icon
                      className="w-4 h-4 text-[var(--muted)] shrink-0"
                      strokeWidth={1.5}
                    />
                    <div className="min-w-0">
                      <div className="text-[15px] font-medium text-[var(--text)] truncate">
                        {item.title}
                      </div>
                      <div className="text-[12px] text-[var(--muted)] truncate">
                        {item.topicName}
                        {item.stoppedAt && item.status === "in_progress"
                          ? `, stopped at ${item.stoppedAt}`
                          : ""}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.estimatedMinutes && (
                      <span className="text-[12px] text-[var(--muted)] tabular-nums hidden sm:inline">
                        {item.estimatedMinutes} min
                      </span>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="mastered"
                      onClick={() => markItemStatus(item, "done")}
                    >
                      Done
                    </Button>
                  </div>
                </ListRow>
              );
            })
          )}
        </div>
      </section>

      {/* Log session bar */}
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
          size="lg"
          className="w-full"
          disabled={completing}
          onClick={() => completeTier(selectedTier)}
        >
          {completing ? "Saving..." : "Log session"}
        </Button>
      </section>

      {/* Secondary Quiet Links */}
      <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-[var(--line)]">
        {countdownLines.length > 0 && (
          <span className="text-[12px] text-[var(--muted)] tabular-nums">
            {countdownLines.join(", ")}
          </span>
        )}
        <button
          type="button"
          onClick={() => setAimlessOpen(true)}
          className="min-h-[44px] text-[14px] text-[var(--muted)] hover:text-[var(--text)]"
        >
          Rough day
        </button>
        <button
          type="button"
          onClick={() => setPlanTomorrowOpen(true)}
          className="min-h-[44px] text-[14px] text-[var(--muted)] hover:text-[var(--text)]"
        >
          Plan tomorrow
        </button>
        <button
          type="button"
          onClick={handleTakeRestDay}
          className="min-h-[44px] text-[14px] text-[var(--muted)] hover:text-[var(--text)]"
        >
          Take a rest day
        </button>
        <Link
          href="/weekly-review"
          className="min-h-[44px] inline-flex items-center text-[14px] text-[var(--muted)] hover:text-[var(--text)]"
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
