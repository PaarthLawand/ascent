"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { QuickGapModal } from "./QuickGapModal";
import { Button } from "./ui/Button";

export interface DueItemRevision {
  scheduleId: number;
  itemId: number;
  topicId: number;
  topicName: string;
  title: string;
  resourceName: string | null;
  resourceUrl: string | null;
  stage: number;
}

const STAGE_DAYS = [1, 3, 7, 14, 30];

export function ItemRevisionReviewer({
  revisions,
  hideCount = false,
}: {
  revisions: DueItemRevision[];
  hideCount?: boolean;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [missedTopicId, setMissedTopicId] = useState<number | null>(null);
  const [gapOpen, setGapOpen] = useState(false);

  if (revisions.length === 0) return null;

  if (index >= revisions.length) {
    return (
      <div className="py-4 border-b border-[var(--hairline)] space-y-2">
        <p className="text-sm font-medium text-[var(--ink)]">
          Item revisions complete.
        </p>
        {missedTopicId && (
          <Button
            type="button"
            variant="attention"
            size="sm"
            onClick={() => setGapOpen(true)}
          >
            Log what tripped you up
          </Button>
        )}
        <QuickGapModal
          open={gapOpen}
          onClose={() => setGapOpen(false)}
          defaultTopicId={missedTopicId}
        />
      </div>
    );
  }

  const rev = revisions[index];
  const stageDay = STAGE_DAYS[Math.min(rev.stage, STAGE_DAYS.length - 1)];

  async function handleResult(result: "got_it" | "almost" | "missed") {
    setSubmitting(true);
    try {
      await fetch(`/api/revisions/${rev.scheduleId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result }),
      });
      if (result === "missed") {
        setMissedTopicId(rev.topicId);
        setGapOpen(true);
      }
      setIndex((i) => i + 1);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="py-4 border-b border-[var(--hairline)] space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>{rev.topicName}</span>
        <span className="tabular-nums">
          Stage {rev.stage + 1} of 5, {stageDay} day interval
          {!hideCount ? ` (${index + 1} of ${revisions.length})` : ""}
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-[var(--ink-muted)]">
          Re-solve or explain from memory
        </p>
        <p className="text-base font-medium text-[var(--ink)] measure">
          {rev.title}
        </p>
        {rev.resourceName && (
          <div className="text-sm text-[var(--primary-text)]">
            {rev.resourceUrl ? (
              <a
                href={rev.resourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                {rev.resourceName}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <span>{rev.resourceName}</span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        <Button
          type="button"
          variant="attention"
          disabled={submitting}
          onClick={() => handleResult("missed")}
        >
          Missed it
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={submitting}
          onClick={() => handleResult("almost")}
        >
          Almost
        </Button>
        <Button
          type="button"
          variant="mastered"
          disabled={submitting}
          onClick={() => handleResult("got_it")}
        >
          Got it
        </Button>
      </div>

      <QuickGapModal
        open={gapOpen}
        onClose={() => setGapOpen(false)}
        defaultTopicId={missedTopicId}
      />
    </div>
  );
}
