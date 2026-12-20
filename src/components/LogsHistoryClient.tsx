"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "./ui/Button";
import { Input, Select } from "./ui/Input";
import { ListRow } from "./ui/ListRow";
import { useUndoToast } from "./UndoToast";
import type { LogActivity } from "@/db/schema";

export interface LogHistoryItem {
  id: number;
  date: string;
  title: string;
  topicId: number | null;
  topicName: string | null;
  roadmapItemId: number | null;
  customTitle: string | null;
  activity: LogActivity;
  minutes: number;
  note: string | null;
}

export function LogsHistoryClient({
  initialLogs,
}: {
  initialLogs: LogHistoryItem[];
}) {
  const router = useRouter();
  const { showToast } = useUndoToast();
  const [logs, setLogs] = useState<LogHistoryItem[]>(initialLogs);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editMinutes, setEditMinutes] = useState(15);
  const [editActivity, setEditActivity] = useState<LogActivity>("learned");
  const [editNote, setEditNote] = useState("");
  const [editDate, setEditDate] = useState("");

  const grouped = useMemo(() => {
    const map = new Map<string, LogHistoryItem[]>();
    for (const l of logs) {
      if (!map.has(l.date)) map.set(l.date, []);
      map.get(l.date)!.push(l);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [logs]);

  function startEdit(l: LogHistoryItem) {
    setEditingId(l.id);
    setEditMinutes(l.minutes);
    setEditActivity(l.activity);
    setEditNote(l.note ?? "");
    setEditDate(l.date);
  }

  async function saveEdit(l: LogHistoryItem) {
    const previous = { ...l };
    const updatedLocal: LogHistoryItem = {
      ...l,
      minutes: editMinutes,
      activity: editActivity,
      note: editNote.trim() || null,
      date: editDate,
    };
    setLogs((prev) => prev.map((x) => (x.id === l.id ? updatedLocal : x)));
    setEditingId(null);

    await fetch(`/api/logs/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        minutes: editMinutes,
        activity: editActivity,
        note: editNote.trim() || null,
        date: editDate,
      }),
    });
    router.refresh();

    showToast("Log entry updated", async () => {
      await fetch(`/api/logs/${l.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minutes: previous.minutes,
          activity: previous.activity,
          note: previous.note,
          date: previous.date,
        }),
      });
      setLogs((prev) => prev.map((x) => (x.id === l.id ? previous : x)));
      router.refresh();
    });
  }

  async function handleDelete(l: LogHistoryItem) {
    const backup = { ...l };
    setLogs((prev) => prev.filter((x) => x.id !== l.id));
    await fetch(`/api/logs/${l.id}`, { method: "DELETE" });
    router.refresh();

    showToast("Log entry deleted", async () => {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roadmapItemId: backup.roadmapItemId,
          customTitle: backup.roadmapItemId ? null : backup.customTitle || backup.title,
          topicId: backup.topicId,
          activity: backup.activity,
          minutes: backup.minutes,
          note: backup.note,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setLogs((prev) => [{ ...backup, id: d.log.id }, ...prev]);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href="/proof"
          className="inline-flex items-center min-h-[44px] text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          Back to proof wall
        </Link>
        <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
          Log history
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Edit or delete past entries. Active days update automatically.
        </p>
      </header>

      {grouped.length === 0 ? (
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6">
          <p className="text-sm text-[var(--ink-muted)]">
            No log entries yet. Tap Log to record your first session.
          </p>
        </section>
      ) : (
        <div className="space-y-6">
          {grouped.map(([date, entries]) => {
            const totalMin = entries.reduce((sum, e) => sum + e.minutes, 0);
            return (
              <section key={date}>
                <div className="flex items-baseline justify-between mb-1">
                  <h2 className="text-base font-semibold text-[var(--ink)] tabular-nums">
                    {date}
                  </h2>
                  <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {totalMin} min total
                  </span>
                </div>

                <div className="border-t border-[var(--hairline)]">
                  {entries.map((entry) =>
                    editingId === entry.id ? (
                      <div
                        key={entry.id}
                        className="my-2 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-3 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                          />
                          <Input
                            type="number"
                            min={1}
                            max={300}
                            value={editMinutes}
                            onChange={(e) =>
                              setEditMinutes(Number(e.target.value))
                            }
                          />
                          <Select
                            value={editActivity}
                            onChange={(e) =>
                              setEditActivity(e.target.value as LogActivity)
                            }
                          >
                            <option value="learned">Learned</option>
                            <option value="practiced">Practiced</option>
                            <option value="revised">Revised</option>
                            <option value="built">Built</option>
                          </Select>
                        </div>
                        <Input
                          type="text"
                          placeholder="Optional note"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => saveEdit(entry)}
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <ListRow
                        key={entry.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--ink)]">
                            {entry.title}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                            {entry.activity}, {entry.minutes} min
                            {entry.topicName ? `, ${entry.topicName}` : ""}
                            {entry.note ? `, ${entry.note}` : ""}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => startEdit(entry)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(entry)}
                          >
                            Delete
                          </Button>
                        </div>
                      </ListRow>
                    )
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
