"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui/Button";

export interface ReviewCardItem {
  id: number;
  topicId: number;
  topicName: string;
  question: string;
  answer: string;
  source: string;
}

interface CardReviewerProps {
  cards: ReviewCardItem[];
  hideCount?: boolean;
  onCardGraded?: () => void;
  onAllDone?: () => void;
}

function pulseHaptic(ms = 10) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
}

export function CardReviewer({
  cards,
  onCardGraded,
  onAllDone,
}: CardReviewerProps) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [exiting, setExiting] = useState<"left" | "right" | "up" | null>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const currentCard = cards[index] ?? null;

  // Keyboard shortcuts: Space flips, 1/2/3 rate Got it / Almost / Missed it
  useEffect(() => {
    if (!currentCard) return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.code === "Space" && !revealed && !exiting) {
        e.preventDefault();
        pulseHaptic(8);
        setRevealed(true);
      } else if (revealed && !submitting && !exiting) {
        if (e.key === "1") handleGrade("got_it");
        else if (e.key === "2") handleGrade("almost");
        else if (e.key === "3") handleGrade("missed");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (cards.length === 0) {
    return (
      <div className="py-4 border-b border-[var(--hairline)]">
        <p className="text-sm text-[var(--ink-muted)]">
          No recall cards due right now.
        </p>
      </div>
    );
  }

  if (index >= cards.length) {
    return (
      <div className="py-4 border-b border-[var(--hairline)] space-y-2">
        <div className="h-[3px] w-full rounded-full bg-[var(--mastered)]" />
        <p className="text-sm font-medium text-[var(--ink)]">
          Recall complete.
        </p>
      </div>
    );
  }

  const card = cards[index];
  const nextCard = cards[index + 1] ?? null;
  const progressPct = Math.round((index / cards.length) * 100);

  function handleFlip() {
    if (revealed || exiting) return;
    pulseHaptic(8);
    setRevealed(true);
  }

  async function handleGrade(grade: "got_it" | "almost" | "missed") {
    if (submitting || exiting) return;
    setSubmitting(true);
    pulseHaptic(12);

    const exitDir =
      grade === "got_it" ? "right" : grade === "missed" ? "left" : "up";
    setExiting(exitDir);

    const url = `/api/cards/${card.id}/review`;
    const body = { grade };

    const sendPromise = fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => {
      if (!navigator.onLine) {
        const queued = JSON.parse(
          localStorage.getItem("ascent-offline-queue") || "[]"
        );
        queued.push({ url, method: "POST", body });
        localStorage.setItem("ascent-offline-queue", JSON.stringify(queued));
      }
    });

    // Weighted physical exit before next card settles in
    await new Promise((r) => window.setTimeout(r, 220));
    await sendPromise;

    setExiting(null);
    setRevealed(false);
    setDragOffset({ x: 0, y: 0 });
    const nextIdx = index + 1;
    setIndex(nextIdx);
    setSubmitting(false);
    onCardGraded?.();
    router.refresh();
    if (nextIdx >= cards.length && onAllDone) {
      onAllDone();
    }
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!revealed || exiting) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!revealed || !pointerStart.current || exiting) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    setDragOffset({ x: dx * 0.55, y: Math.min(0, dy * 0.45) });
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!revealed || !pointerStart.current || exiting) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    pointerStart.current = null;

    if (dx > 75) {
      handleGrade("got_it");
    } else if (dx < -75) {
      handleGrade("missed");
    } else if (dy < -65) {
      handleGrade("almost");
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  }

  const tx =
    exiting === "right"
      ? 260
      : exiting === "left"
      ? -260
      : dragOffset.x;
  const ty = exiting === "up" ? -160 : dragOffset.y;
  const rot =
    exiting === "right"
      ? 9
      : exiting === "left"
      ? -9
      : Math.max(-8, Math.min(8, dragOffset.x * 0.04));

  return (
    <div className="py-4 border-b border-[var(--hairline)] space-y-4">
      <div className="h-[3px] w-full rounded-full bg-[var(--hairline)] overflow-hidden">
        <div
          className="h-full bg-[var(--primary)] transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Physical Deck Stack */}
      <div className="relative pb-2">
        {nextCard && (
          <div
            aria-hidden="true"
            className="absolute inset-x-2 top-2 bottom-0 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] opacity-60 transition-transform duration-200 ease-out"
            style={{
              transform: exiting ? "scale(1) translateY(-4px)" : "scale(0.96)",
            }}
          />
        )}

        <div
          role={!revealed ? "button" : undefined}
          tabIndex={!revealed ? 0 : undefined}
          onClick={handleFlip}
          onKeyDown={(e) => {
            if (!revealed && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              handleFlip();
            }
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            pointerStart.current = null;
            setDragOffset({ x: 0, y: 0 });
          }}
          style={{
            transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`,
            opacity: exiting ? 0 : 1,
            transition: pointerStart.current
              ? "none"
              : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out",
          }}
          className={`relative z-10 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-5 space-y-3 select-none ${
            !revealed ? "cursor-pointer" : "touch-pan-y"
          }`}
        >
          <div className="text-xs text-[var(--ink-muted)]">
            {card.topicName}
            {card.source === "gap_log" ? ", from gap log" : ""}
          </div>

          <p className="text-base font-medium text-[var(--ink)] whitespace-pre-line measure">
            {card.question}
          </p>

          {!revealed ? (
            <p className="text-xs text-[var(--primary-text)] pt-2">
              Tap card to flip
            </p>
          ) : (
            <div className="pt-3 border-t border-[var(--hairline)] space-y-2">
              <p className="text-sm text-[var(--ink)] whitespace-pre-line measure leading-relaxed">
                {card.answer}
              </p>
              <p className="text-xs text-[var(--muted)]">
                Swipe or press 1 (got it), 2 (almost), 3 (missed)
              </p>
            </div>
          )}
        </div>
      </div>

      {revealed && (
        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            variant="attention"
            disabled={submitting}
            onClick={() => handleGrade("missed")}
          >
            Missed it
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={() => handleGrade("almost")}
          >
            Almost
          </Button>
          <Button
            type="button"
            variant="mastered"
            disabled={submitting}
            onClick={() => handleGrade("got_it")}
          >
            Got it
          </Button>
        </div>
      )}
    </div>
  );
}
