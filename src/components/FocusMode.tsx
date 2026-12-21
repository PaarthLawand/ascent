"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import type { SessionRoadmapItem } from "@/lib/engine/session";

const TIMER_KEY = "ascent-focus-timer";

interface FocusModeProps {
  item: SessionRoadmapItem | null;
  onBack: (stoppedAt?: string) => void;
  onDone: (item: SessionRoadmapItem, elapsedMinutes: number) => void;
}

export function FocusMode({ item, onBack, onDone }: FocusModeProps) {
  const [seconds, setSeconds] = useState(0);
  const [stoppedAt, setStoppedAt] = useState("");

  useEffect(() => {
    if (!item) return;
    setStoppedAt(item.stoppedAt ?? "");

    // Resume persistent timer if already running for this item
    let startedAt = Date.now();
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          itemId: number;
          startedAt: number;
        };
        if (parsed.itemId === item.id && typeof parsed.startedAt === "number") {
          startedAt = parsed.startedAt;
        } else {
          localStorage.setItem(
            TIMER_KEY,
            JSON.stringify({ itemId: item.id, startedAt })
          );
        }
      } else {
        localStorage.setItem(
          TIMER_KEY,
          JSON.stringify({ itemId: item.id, startedAt })
        );
      }
    } catch {
      // ignore storage errors
    }

    const updateElapsed = () => {
      setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    };
    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [item]);

  if (!item) return null;

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  const elapsedMinutes = Math.max(1, Math.round(seconds / 60));

  async function handleBack() {
    if (!item) return;
    const trimmed = stoppedAt.trim();
    if (trimmed !== (item.stoppedAt ?? "")) {
      await fetch(`/api/roadmap/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "in_progress",
          stoppedAt: trimmed || null,
        }),
      });
    }
    onBack(trimmed);
  }

  function handleDone() {
    if (!item) return;
    try {
      localStorage.removeItem(TIMER_KEY);
    } catch {
      // ignore
    }
    onDone(item, elapsedMinutes);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Focus on ${item.title}`}
      className="fixed inset-0 z-50 bg-[var(--background)] text-[var(--ink)] flex flex-col justify-between p-6 pb-safe"
    >
      <div className="max-w-[640px] w-full mx-auto">
        <button
          type="button"
          onClick={handleBack}
          className="min-h-[44px] px-2 -ml-2 text-sm text-[var(--muted)] hover:text-[var(--text)]"
        >
          Back
        </button>
      </div>

      <div className="max-w-[640px] w-full mx-auto text-center space-y-6 my-auto">
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {item.title}
          </h1>
          {item.resourceName && (
            <div className="text-sm text-[var(--primary-text)]">
              {item.resourceUrl ? (
                <a
                  href={item.resourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:underline min-h-[44px]"
                >
                  {item.resourceName}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span>{item.resourceName}</span>
              )}
            </div>
          )}
          {item.notes && (
            <p className="text-sm text-[var(--ink-muted)] measure mx-auto whitespace-pre-line pt-1">
              {item.notes}
            </p>
          )}
        </div>

        <div className="font-display text-5xl sm:text-6xl font-semibold text-[var(--ink)] tabular-nums">
          {mins}:{secs}
        </div>

        <div className="max-w-sm mx-auto">
          <Input
            type="text"
            value={stoppedAt}
            onChange={(e) => setStoppedAt(e.target.value)}
            placeholder="Where you stopped (e.g. lecture 7, 14:20)"
          />
        </div>
      </div>

      <div className="max-w-xl w-full mx-auto pb-4">
        <Button
          type="button"
          variant="primary"
          className="w-full"
          onClick={handleDone}
        >
          Done
        </Button>
      </div>
    </div>
  );
}
