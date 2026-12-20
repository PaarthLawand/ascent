"use client";

import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";

interface CompletionMomentProps {
  open: boolean;
  onClose: () => void;
  minutes: number;
  itemsDone: number;
  cardsReviewed: number;
}

export function CompletionMoment({
  open,
  onClose,
  minutes,
  itemsDone,
  cardsReviewed,
}: CompletionMomentProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Session logged"
      subtitle="Today counts. The sky shifted upward."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-4 py-4 border-t border-b border-[var(--hairline)]">
          <div>
            <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
              {minutes}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">Minutes</div>
          </div>
          <div>
            <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
              {itemsDone}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">Items done</div>
          </div>
          <div>
            <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
              {cardsReviewed}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              Cards reviewed
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          className="w-full"
          onClick={onClose}
        >
          Back to today
        </Button>
      </div>
    </Sheet>
  );
}
