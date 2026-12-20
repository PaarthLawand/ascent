"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { Input, Select, Textarea } from "./ui/Input";

interface TopicOption {
  id: number;
  name: string;
  category: string;
}

interface QuickGapModalProps {
  open: boolean;
  onClose: () => void;
  defaultTopicId?: number | null;
}

export function QuickGapModal({
  open,
  onClose,
  defaultTopicId = null,
}: QuickGapModalProps) {
  const router = useRouter();
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [title, setTitle] = useState("");
  const [topicId, setTopicId] = useState<string>(
    defaultTopicId ? String(defaultTopicId) : ""
  );
  const [whatIGotWrong, setWhatIGotWrong] = useState("");
  const [correctUnderstanding, setCorrectUnderstanding] = useState("");
  const [source, setSource] = useState<"practice" | "mock" | "OA" | "interview">(
    "practice"
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSavedMsg(null);
    setError(null);
    if (defaultTopicId) setTopicId(String(defaultTopicId));
    try {
      const raw = localStorage.getItem("ascent-gap-draft");
      if (raw) {
        const d = JSON.parse(raw);
        if (d.title) setTitle(d.title);
        if (d.whatIGotWrong) setWhatIGotWrong(d.whatIGotWrong);
        if (d.correctUnderstanding) setCorrectUnderstanding(d.correctUnderstanding);
      }
    } catch {
      // ignore
    }

    fetch("/api/topics")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.topics)) setTopics(d.topics);
      })
      .catch(() => {});
  }, [open, defaultTopicId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !whatIGotWrong.trim() || !correctUnderstanding.trim()) {
      setError("Fill in the title, what tripped you up, and the takeaway.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/gaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          topicId: topicId ? Number(topicId) : null,
          whatIGotWrong,
          correctUnderstanding,
          source,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not save gap");
      }
      setSavedMsg("Gap logged and revision card scheduled for tomorrow.");
      setTitle("");
      setWhatIGotWrong("");
      setCorrectUnderstanding("");
      try {
        localStorage.removeItem("ascent-gap-draft");
      } catch {
        // ignore
      }
      router.refresh();
      setTimeout(() => {
        setSavedMsg(null);
        onClose();
      }, 750);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save gap");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log a gap"
      subtitle="Saves the gap and schedules a revision card for tomorrow."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
            What caught you out
          </label>
          <Input
            type="text"
            autoFocus
            placeholder="Forgot B+ tree leaf nodes are linked"
            value={title}
            onChange={(e) => {
              const v = e.target.value;
              setTitle(v);
              try {
                localStorage.setItem(
                  "ascent-gap-draft",
                  JSON.stringify({ title: v, whatIGotWrong, correctUnderstanding })
                );
              } catch {
                // ignore
              }
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
              Topic
            </label>
            <Select
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            >
              <option value="">General</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
              Source
            </label>
            <Select
              value={source}
              onChange={(e) =>
                setSource(
                  e.target.value as "practice" | "mock" | "OA" | "interview"
                )
              }
            >
              <option value="practice">Practice</option>
              <option value="mock">Mock</option>
              <option value="OA">OA</option>
              <option value="interview">Interview</option>
            </Select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
            What you assumed or got wrong
          </label>
          <Textarea
            rows={2}
            placeholder="Thought hash index works for range queries"
            value={whatIGotWrong}
            onChange={(e) => setWhatIGotWrong(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
            Correct understanding
          </label>
          <Textarea
            rows={2}
            placeholder="Hash index is equality only; B+ tree handles ranges via linked leaves."
            value={correctUnderstanding}
            onChange={(e) => setCorrectUnderstanding(e.target.value)}
          />
        </div>

        {error && (
          <p className="text-xs text-[var(--ink)] bg-[var(--attention-soft)] border border-[var(--attention)] rounded-[var(--radius-sm)] px-3 py-2">
            {error}
          </p>
        )}

        {savedMsg && (
          <p className="text-xs text-[var(--ink)] bg-[var(--highlight-soft)] border border-[var(--highlight)] rounded-[var(--radius-sm)] px-3 py-2">
            {savedMsg}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Saving..." : "Save gap"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
