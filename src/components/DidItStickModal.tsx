"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { Input, Select, Textarea } from "./ui/Input";

interface DidItStickModalProps {
  open: boolean;
  onClose: () => void;
  item: {
    id: number;
    topicId: number;
    title: string;
    type: "learn" | "practice" | "project" | "revise";
    estimatedMinutes?: number | null;
  } | null;
}

interface CardDraft {
  question: string;
  answer: string;
}

export function DidItStickModal({ open, onClose, item }: DidItStickModalProps) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<CardDraft[]>([
    { question: "", answer: "" },
  ]);
  const [solvedWithoutHints, setSolvedWithoutHints] = useState<boolean>(true);
  const [timeTakenMin, setTimeTakenMin] = useState<number>(25);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium"
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    setDrafts([{ question: "", answer: "" }]);
    setSolvedWithoutHints(true);
    setTimeTakenMin(item.estimatedMinutes ?? 25);
    setDifficulty("medium");
  }, [open, item]);

  if (!item) return null;

  function addDraft() {
    if (drafts.length >= 3) return;
    setDrafts([...drafts, { question: "", answer: "" }]);
  }

  function updateDraft(idx: number, field: "question" | "answer", val: string) {
    setDrafts((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, [field]: val } : d))
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;
    setSaving(true);
    try {
      const validCards = drafts
        .map((d) => ({
          topicId: item.topicId,
          question: d.question.trim() || `Key takeaway: ${item.title}`,
          answer: d.answer.trim(),
        }))
        .filter((c) => c.answer.length > 0);

      if (validCards.length > 0) {
        await fetch("/api/cards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cards: validCards }),
        });
      }

      if (item.type === "practice") {
        await fetch("/api/problems", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: item.title,
            topicId: item.topicId,
            difficulty,
            solved: true,
            neededHint: !solvedWithoutHints,
            timeTakenMin,
            platform: "Custom roadmap",
          }),
        });
      }

      router.refresh();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Did it stick?"
      subtitle={`${item.title}. Add 1 to 3 things to remember, or skip.`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {item.type === "practice" && (
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-3.5 space-y-3">
            <p className="text-xs font-medium text-[var(--ink)]">
              Practice result
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--ink-muted)]">
                Solved without hints?
              </span>
              <Button
                type="button"
                size="sm"
                variant={solvedWithoutHints ? "mastered" : "secondary"}
                onClick={() => setSolvedWithoutHints(true)}
              >
                Yes
              </Button>
              <Button
                type="button"
                size="sm"
                variant={!solvedWithoutHints ? "attention" : "secondary"}
                onClick={() => setSolvedWithoutHints(false)}
              >
                Needed hint
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs text-[var(--ink-muted)] space-y-1 block">
                <span>Time taken (min)</span>
                <Input
                  type="number"
                  min={1}
                  max={240}
                  value={timeTakenMin}
                  onChange={(e) => setTimeTakenMin(Number(e.target.value))}
                />
              </label>
              <label className="text-xs text-[var(--ink-muted)] space-y-1 block">
                <span>Difficulty</span>
                <Select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as "easy" | "medium" | "hard")
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </label>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {drafts.map((d, idx) => (
            <div
              key={idx}
              className="space-y-2 pb-3 border-b border-[var(--hairline)] last:border-b-0"
            >
              <Input
                type="text"
                placeholder="Question (optional, or leave blank for one-line note)"
                value={d.question}
                onChange={(e) => updateDraft(idx, "question", e.target.value)}
              />
              <Textarea
                rows={2}
                placeholder="Answer or takeaway to remember"
                value={d.answer}
                onChange={(e) => updateDraft(idx, "answer", e.target.value)}
              />
            </div>
          ))}

          {drafts.length < 3 && (
            <button
              type="button"
              onClick={addDraft}
              className="min-h-[38px] text-xs font-medium text-[var(--primary-text)] hover:underline"
            >
              Add another takeaway ({drafts.length} of 3)
            </button>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Skip
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Saving..." : "Save takeaways"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
