"use client";

import { useState } from "react";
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
  onAllDone?: () => void;
}

export function CardReviewer({
  cards,
  hideCount = false,
  onAllDone,
}: CardReviewerProps) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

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
      <div className="py-4 border-b border-[var(--hairline)]">
        <p className="text-sm font-medium text-[var(--ink)] tabular-nums">
          Recall complete ({completedCount} reviewed).
        </p>
      </div>
    );
  }

  const card = cards[index];

  async function handleGrade(grade: "got_it" | "almost" | "missed") {
    setSubmitting(true);
    try {
      await fetch(`/api/cards/${card.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade }),
      });
      setCompletedCount((c) => c + 1);
      setRevealed(false);
      const nextIdx = index + 1;
      setIndex(nextIdx);
      router.refresh();
      if (nextIdx >= cards.length && onAllDone) {
        onAllDone();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="py-4 border-b border-[var(--hairline)] space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>
          {card.topicName}
          {card.source === "gap_log" ? ", from gap log" : ""}
        </span>
        {!hideCount && (
          <span className="tabular-nums">
            {index + 1} of {cards.length}
          </span>
        )}
      </div>

      <p className="text-base font-medium text-[var(--ink)] whitespace-pre-line measure">
        {card.question}
      </p>

      {!revealed ? (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => setRevealed(true)}
        >
          Reveal answer
        </Button>
      ) : (
        <div className="space-y-4 pt-3 border-t border-[var(--hairline)]">
          <p className="text-sm text-[var(--ink)] whitespace-pre-line measure leading-relaxed">
            {card.answer}
          </p>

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
        </div>
      )}
    </div>
  );
}
