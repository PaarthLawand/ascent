"use client";

import { useRef, useState } from "react";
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
      // ignore on unsupported browsers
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
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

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
  const progressPct = Math.round((index / cards.length) * 100);

  function handleFlip() {
    if (revealed) return;
    pulseHaptic(8);
    setRevealed(true);
  }

  async function handleGrade(grade: "got_it" | "almost" | "missed") {
    if (submitting) return;
    setSubmitting(true);
    pulseHaptic(12);
    const url = `/api/cards/${card.id}/review`;
    const body = { grade };

    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      if (!navigator.onLine) {
        const queued = JSON.parse(
          localStorage.getItem("ascent-offline-queue") || "[]"
        );
        queued.push({ url, method: "POST", body });
        localStorage.setItem("ascent-offline-queue", JSON.stringify(queued));
      }
    } finally {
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
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!revealed) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!revealed || !pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    setDragOffset({ x: dx * 0.35, y: Math.min(0, dy * 0.35) });
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!revealed || !pointerStart.current) return;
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

  return (
    <div className="py-4 border-b border-[var(--hairline)] space-y-4">
      {/* Thin Progress Line (no overdue/total numbers) */}
      <div className="h-[3px] w-full rounded-full bg-[var(--hairline)] overflow-hidden">
        <div
          className="h-full bg-[var(--primary)] transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Tap-to-flip / Swipeable Card Surface */}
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
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
          transition: pointerStart.current ? "none" : "transform 180ms ease-out",
        }}
        className={`rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-5 space-y-3 select-none ${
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
            <p className="text-[11px] text-[var(--ink-muted)]">
              Swipe left (missed), up (almost), right (got it)
            </p>
          </div>
        )}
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
