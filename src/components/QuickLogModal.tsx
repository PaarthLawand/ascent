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
  const [changingItem, setChangingItem] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [topicId, setTopicId] = useState<string>("");
  const [minutes, setMinutes] = useState<number>(30);
  const [activity, setActivity] = useState<LogActivity>("learned");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setChangingItem(false);
    setSavedMsg(null);
    setError(null);
    // Restore last-used minutes & activity
    try {
      const lastMin = Number(localStorage.getItem("ascent-last-log-min"));
      if (lastMin >= 1 && lastMin <= 300) setMinutes(lastMin);
      const lastAct = localStorage.getItem("ascent-last-log-act") as LogActivity | null;
      if (lastAct && ["learned", "revised", "practiced", "built"].includes(lastAct)) {
        setActivity(lastAct);
      }
      const draft = localStorage.getItem("ascent-log-draft");
      if (draft) setCustomTitle(draft);
    } catch {
      // ignore
    }
    fetch("/api/logs")
      .then((r) => r.json())
      .then((d) => {
        const nextList: ItemChoice[] = d.nextUp ?? [];
        setNextUp(nextList);
        setAllItems(d.items ?? []);
        setTopics(d.topics ?? []);
        if (nextList.length > 0) {
          setSelectedItemId(nextList[0].id);
          setCustomTitle("");
        } else {
          setSelectedItemId(null);
          setChangingItem(true);
        }
      })
      .catch(() => {});
  }, [open]);

  const selectedItem = useMemo(
    () => allItems.find((i) => i.id === selectedItemId) ?? nextUp[0] ?? null,
    [allItems, nextUp, selectedItemId]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return nextUp;
    return allItems
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.topicName.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [search, nextUp, allItems]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItemId && !customTitle.trim()) {
      setError("Pick a roadmap item or enter what you worked on.");
      return;
    }
    setSaving(true);
    setError(null);

    const payload = {
      roadmapItemId: selectedItemId,
      customTitle: selectedItemId ? null : customTitle.trim(),
      topicId: selectedItemId ? null : topicId ? Number(topicId) : null,
      activity,
      minutes,
      note: null,
    };

    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not save log");
      }
      setSavedMsg("Logged. Today counts as active.");
      setCustomTitle("");
      try {
        localStorage.setItem("ascent-last-log-min", String(minutes));
        localStorage.setItem("ascent-last-log-act", activity);
        localStorage.removeItem("ascent-log-draft");
      } catch {
        // ignore
      }
      router.refresh();
      setTimeout(() => {
        setSavedMsg(null);
        onClose();
      }, 550);
    } catch (err) {
      if (!navigator.onLine) {
        // Queue for offline replay (Step 5 syncs automatically)
        const queued = JSON.parse(
          localStorage.getItem("ascent-offline-queue") || "[]"
        );
        queued.push({ url: "/api/logs", method: "POST", body: payload });
        localStorage.setItem("ascent-offline-queue", JSON.stringify(queued));
        setSavedMsg("Saved offline. Will sync when back online.");
        setTimeout(() => {
          setSavedMsg(null);
          onClose();
        }, 700);
      } else {
        setError(err instanceof Error ? err.message : "Could not save log");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Log work">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Prefilled Next Up or Change */}
        {!changingItem && selectedItem ? (
          <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[var(--hairline)]">
            <div className="min-w-0">
              <div className="text-xs text-[var(--ink-muted)]">Next up</div>
              <div className="text-sm font-medium text-[var(--ink)] truncate">
                {selectedItem.title}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChangingItem(true)}
              className="min-h-[44px] px-2 text-xs font-medium text-[var(--primary-text)] hover:underline shrink-0"
            >
              Change
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Pick item or type off-roadmap work
              </span>
              {selectedItem && (
                <button
                  type="button"
                  onClick={() => setChangingItem(false)}
                  className="text-xs text-[var(--primary-text)] hover:underline"
                >
                  Done
                </button>
              )}
            </div>

            {allItems.length > 0 && (
              <Input
                type="text"
                placeholder="Search roadmap items"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            )}

            {filteredItems.length > 0 && (
              <div className="border-t border-b border-[var(--hairline)] divide-y divide-[var(--hairline)] max-h-36 overflow-y-auto">
                {filteredItems.map((it) => {
                  const selected = selectedItemId === it.id;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        setSelectedItemId(it.id);
                        setCustomTitle("");
                        setChangingItem(false);
                      }}
                      className={`w-full min-h-[44px] px-2 py-2 text-left text-sm flex items-center justify-between gap-2 ${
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
              autoFocus
              placeholder="Or off-roadmap work"
              value={customTitle}
              onChange={(e) => {
                const v = e.target.value;
                setCustomTitle(v);
                try {
                  if (v.trim()) localStorage.setItem("ascent-log-draft", v);
                  else localStorage.removeItem("ascent-log-draft");
                } catch {
                  // ignore
                }
                if (v.trim()) setSelectedItemId(null);
              }}
            />

            {customTitle.trim() && topics.length > 0 && (
              <Select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
              >
                <option value="">Topic (optional)</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            )}
          </div>
        )}

        {/* Minute chips: 15 / 30 / 45 / 60 + custom */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--ink-muted)]">
            Minutes
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {[15, 30, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(m)}
                className={`min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-xs font-medium tabular-nums border transition-colors ${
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
              inputMode="numeric"
              min={1}
              max={300}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              aria-label="Custom minutes"
              className="w-16 min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-2 text-xs text-[var(--ink)] tabular-nums"
            />
          </div>
        </div>

        {/* Activity chips */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--ink-muted)]">
            Activity
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {(["learned", "revised", "practiced", "built"] as const).map(
              (act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setActivity(act)}
                  className={`min-h-[44px] rounded-[var(--radius-sm)] text-xs font-medium capitalize border transition-colors ${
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

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={saving}
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
