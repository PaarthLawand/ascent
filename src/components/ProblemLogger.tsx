"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui/Button";
import { Input, Select } from "./ui/Input";

interface ProblemLoggerProps {
  topicId: number;
  topicName: string;
  defaultDifficulty?: "easy" | "medium" | "hard";
  onLogged?: () => void;
}

export function ProblemLogger({
  topicId,
  topicName,
  defaultDifficulty = "easy",
  onLogged,
}: ProblemLoggerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("LeetCode");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    defaultDifficulty
  );
  const [timeTakenMin, setTimeTakenMin] = useState(20);
  const [neededHint, setNeededHint] = useState(false);
  const [solved, setSolved] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/problems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          platform,
          topicId,
          difficulty,
          timeTakenMin,
          neededHint,
          solved,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTitle("");
        setOpen(false);
        router.refresh();
        onLogged?.();
      }
    } finally {
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <p className="text-xs text-[var(--ink)] bg-[var(--mastered-soft)] border border-[var(--mastered)] rounded-[var(--radius-sm)] px-3 py-2">
        Logged problem for {topicName}.
      </p>
    );
  }

  if (!open) {
    return (
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setOpen(true)}
      >
        Log problem
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-4 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Input
          type="text"
          required
          placeholder="Problem name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <Select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            <option value="LeetCode">LeetCode</option>
            <option value="GFG">GFG</option>
            <option value="CodeStudio">CodeStudio</option>
            <option value="Codeforces">Codeforces</option>
          </Select>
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
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink)]">
        <label className="flex items-center gap-1.5">
          <span>Minutes:</span>
          <input
            type="number"
            min={1}
            max={180}
            value={timeTakenMin}
            onChange={(e) => setTimeTakenMin(Number(e.target.value))}
            className="w-16 min-h-[36px] rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-2 text-xs tabular-nums"
          />
        </label>

        <label className="flex items-center gap-1.5 min-h-[36px] cursor-pointer">
          <input
            type="checkbox"
            checked={solved}
            onChange={(e) => setSolved(e.target.checked)}
          />
          Solved
        </label>

        <label className="flex items-center gap-1.5 min-h-[36px] cursor-pointer">
          <input
            type="checkbox"
            checked={neededHint}
            onChange={(e) => setNeededHint(e.target.checked)}
          />
          Needed hint
        </label>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? "Saving..." : "Save problem"}
        </Button>
      </div>
    </form>
  );
}
