"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { Input, Select } from "./ui/Input";
import type { LogActivity } from "@/db/schema";

interface ItemChoice {
  id: number;
  topicId: number;
  topicName: string;
  title: string;
  type: string;
  status: string;
}

interface TopicChoice {
  id: number;
  name: string;
}

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickLogModal({ open, onClose }: QuickLogModalProps) {
  const router = useRouter();
  const [nextUp, setNextUp] = useState<ItemChoice[]>([]);
  const [allItems, setAllItems] = useState<ItemChoice[]>([]);
  const [topics, setTopics] = useState<TopicChoice[]>([]);
  const [search, setSearch] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [topicId, setTopicId] = useState<string>("");
  const [minutes, setMinutes] = useState<number>(20);
  const [activity, setActivity] = useState<LogActivity>("learned");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setSavedMsg(null);
    setError(null);
    fetch("/api/logs")
      .then((r) => r.json())
      .then((d) => {
        setNextUp(d.nextUp ?? []);
        setAllItems(d.items ?? []);
        setTopics(d.topics ?? []);
        if ((d.nextUp ?? []).length > 0 && !selectedItemId && !customTitle) {
          setSelectedItemId(d.nextUp[0].id);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return nextUp;
    return allItems
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.topicName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [search, nextUp, allItems]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItemId && !customTitle.trim()) {
      setError("Pick a roadmap item or enter what you worked on.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roadmapItemId: selectedItemId,
          customTitle: selectedItemId ? null : customTitle.trim(),
          topicId: selectedItemId ? null : topicId ? Number(topicId) : null,
          activity,
          minutes,
          note: note.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not save log");
      }
      setSavedMsg("Logged. Today counts as active.");
      setCustomTitle("");
      setNote("");
      router.refresh();
      setTimeout(() => {
        setSavedMsg(null);
        onClose();
      }, 650);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save log");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log work"
      subtitle="Any logged session counts today as active."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Input
            type="text"
            placeholder="Search roadmap items"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {filteredItems.length > 0 && (
            <div className="border-t border-b border-[var(--hairline)] divide-y divide-[var(--hairline)] max-h-40 overflow-y-auto">
              {filteredItems.map((it) => {
                const selected = selectedItemId === it.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      setSelectedItemId(selected ? null : it.id);
                      setCustomTitle("");
                    }}
                    className={`w-full min-h-[44px] px-2 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? "bg-[var(--primary-soft)] text-[var(--ink)] font-medium"
                        : "text-[var(--ink)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    <span className="truncate">{it.title}</span>
                    <span className="text-xs text-[var(--ink-muted)] shrink-0">
                      {it.topicName}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <Input
            type="text"
            placeholder="Or enter off-roadmap work"
            value={customTitle}
            onChange={(e) => {
              setCustomTitle(e.target.value);
              if (e.target.value.trim()) setSelectedItemId(null);
            }}
          />

          {customTitle.trim() && topics.length > 0 && (
            <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">Topic (optional)</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--ink-muted)]">
            Minutes
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {[10, 15, 25, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(m)}
                className={`min-h-[40px] px-3 rounded-[var(--radius-sm)] text-xs font-medium tabular-nums border transition-colors ${
                  minutes === m
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                    : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)]"
                }`}
              >
                {m}m
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={300}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              aria-label="Custom minutes"
              className="w-16 min-h-[40px] rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-2 text-xs text-[var(--ink)] tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--ink-muted)]">
            Activity
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {(["learned", "practiced", "revised", "built"] as const).map(
              (act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setActivity(act)}
                  className={`min-h-[40px] rounded-[var(--radius-sm)] text-xs font-medium capitalize border transition-colors ${
                    activity === act
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                      : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)]"
                  }`}
                >
                  {act}
                </button>
              )
            )}
          </div>
        </div>

        <Input
          type="text"
          placeholder="Optional one-line note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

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
            {saving ? "Saving..." : "Save log"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
