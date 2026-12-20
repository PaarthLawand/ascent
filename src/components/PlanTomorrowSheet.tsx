"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import type { SessionRoadmapItem } from "@/lib/engine/session";
import { addDays } from "@/lib/date";

interface PlanTomorrowSheetProps {
  open: boolean;
  onClose: () => void;
  today: string;
  items: SessionRoadmapItem[];
}

export function PlanTomorrowSheet({
  open,
  onClose,
  today,
  items,
}: PlanTomorrowSheetProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setSelectedId(items[0]?.id ?? null);
  }, [open, items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items.slice(0, 5);
    return items
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.topicName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [items, search]);

  async function handleSave() {
    if (!selectedId) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plannedFirstItemId: selectedId,
          plannedFirstDate: addDays(today, 1),
        }),
      });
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
      title="What's the first thing tomorrow?"
      subtitle="Set one clear starting point so tomorrow takes no deciding."
    >
      <div className="space-y-4">
        {items.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">
            No pending roadmap items to pick from yet.
          </p>
        ) : (
          <>
            <Input
              type="search"
              placeholder="Search items"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="border-t border-b border-[var(--hairline)] divide-y divide-[var(--hairline)] max-h-56 overflow-y-auto">
              {filtered.map((it) => {
                const selected = selectedId === it.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setSelectedId(it.id)}
                    className={`w-full min-h-[44px] px-2.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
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
          </>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Skip
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={saving || !selectedId}
            onClick={handleSave}
          >
            {saving ? "Saving..." : "Save for tomorrow"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
