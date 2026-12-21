"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { Input, Select, Textarea } from "./ui/Input";
import { ListRow } from "./ui/ListRow";
import {
  isSoundEnabled,
  setSoundEnabled,
  startAmbientWind,
  stopAmbientWind,
} from "@/lib/ambientSound";

export interface SettingsDTO {
  dailyMinutesAvailable: number;
  weeklyApplicationTarget: number;
  theme: "light" | "dark" | "system";
  pauseStartDate: string | null;
  pauseEndDate: string | null;
  targetApplyDate: string | null;
  targetReadyDate: string | null;
  letterToSelf: string | null;
  lastBackupAt: string | null;
}

async function clearClientState() {
  try {
    localStorage.removeItem("ascent-offline-queue");
    localStorage.removeItem("ascent-focus-timer");
    localStorage.removeItem("ascent-theme");
    sessionStorage.clear();
  } catch {
    // ignore
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
  try {
    if ("indexedDB" in window && typeof indexedDB.databases === "function") {
      const dbs = await indexedDB.databases();
      for (const dbInfo of dbs) {
        if (dbInfo.name) indexedDB.deleteDatabase(dbInfo.name);
      }
    }
  } catch {
    // ignore
  }
}

export function SettingsClient({
  initial,
  showVolumeWarning = false,
}: {
  initial: SettingsDTO;
  showVolumeWarning?: boolean;
}) {
  const router = useRouter();
  const [dailyMinutes, setDailyMinutes] = useState(
    initial.dailyMinutesAvailable
  );
  const [weeklyTarget, setWeeklyTarget] = useState(
    initial.weeklyApplicationTarget
  );
  const [theme, setTheme] = useState<"light" | "dark" | "system">(
    initial.theme
  );
  const [targetApplyDate, setTargetApplyDate] = useState(
    initial.targetApplyDate ?? ""
  );
  const [targetReadyDate, setTargetReadyDate] = useState(
    initial.targetReadyDate ?? ""
  );
  const [pauseStartDate, setPauseStartDate] = useState(
    initial.pauseStartDate ?? ""
  );
  const [pauseEndDate, setPauseEndDate] = useState(initial.pauseEndDate ?? "");
  const [letterToSelf, setLetterToSelf] = useState(initial.letterToSelf ?? "");

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [calmMode, setCalmMode] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const storedCalm = localStorage.getItem("ascent-calm-mode");
    setCalmMode(
      storedCalm === "true" || (storedCalm === null && prefersReduced)
    );
    setSoundOn(isSoundEnabled());
  }, []);

  function toggleCalmMode(next: boolean) {
    setCalmMode(next);
    localStorage.setItem("ascent-calm-mode", next ? "true" : "false");
    if (next) {
      document.documentElement.setAttribute("data-calm", "true");
    } else {
      document.documentElement.removeAttribute("data-calm");
    }
  }

  function toggleSound(next: boolean) {
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      startAmbientWind();
    } else {
      stopAmbientWind();
    }
  }

  // Reset confirmation modal
  const [resetMode, setResetMode] = useState<
    "clear_activity" | "delete_all" | null
  >(null);
  const [resetInput, setResetInput] = useState("");
  const [resetting, setResetting] = useState(false);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  // Restore confirmation
  const [pendingRestore, setPendingRestore] = useState<unknown | null>(null);
  const [restoreFilename, setRestoreFilename] = useState<string>("");
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (resetMode && cancelBtnRef.current) {
      cancelBtnRef.current.focus();
    }
  }, [resetMode]);

  function applyThemeToDom(next: "light" | "dark" | "system") {
    if (next === "system") {
      document.documentElement.removeAttribute("data-theme");
      localStorage.removeItem("ascent-theme");
    } else {
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("ascent-theme", next);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dailyMinutesAvailable: dailyMinutes,
          weeklyApplicationTarget: weeklyTarget,
          theme,
          targetApplyDate: targetApplyDate || null,
          targetReadyDate: targetReadyDate || null,
          pauseStartDate: pauseStartDate || null,
          pauseEndDate: pauseEndDate || null,
          letterToSelf: letterToSelf.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        applyThemeToDom(theme);
        setNotice(
          data.shiftedDays > 0
            ? `Settings saved. Revisions shifted forward by ${data.shiftedDays} day${
                data.shiftedDays === 1 ? "" : "s"
              }.`
            : "Settings saved."
        );
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleClearPause() {
    setPauseStartDate("");
    setPauseEndDate("");
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pauseStartDate: null, pauseEndDate: null }),
    });
    setNotice("Pause ended.");
    router.refresh();
  }

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(
    initial.lastBackupAt
  );

  const backupOlderThan7Days =
    !lastBackupAt ||
    Date.now() - new Date(lastBackupAt).getTime() > 7 * 24 * 60 * 60 * 1000;

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    await clearClientState();
    window.location.href = "/login";
  }

  function handleDownloadBackup() {
    setLastBackupAt(new Date().toISOString());
    window.location.href = "/api/data/backup";
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setPendingRestore(parsed);
      } catch {
        setNotice("Could not read that JSON file.");
      }
    };
    reader.readAsText(file);
  }

  async function handleConfirmRestore() {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      const res = await fetch("/api/data/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingRestore),
      });
      if (res.ok) {
        await clearClientState();
        window.location.href = "/";
      } else {
        const d = await res.json().catch(() => ({}));
        setNotice(d.error || "Restore failed.");
      }
    } finally {
      setRestoring(false);
      setPendingRestore(null);
    }
  }

  async function handleConfirmReset() {
    if (!resetMode || resetInput !== "RESET") return;
    setResetting(true);
    try {
      const res = await fetch("/api/data/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: resetMode }),
      });
      if (res.ok) {
        await clearClientState();
        if (resetMode === "delete_all") {
          window.location.href = "/";
        } else {
          window.location.reload();
        }
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-0.5">
          Preferences, rest days, target dates, and data management.
        </p>
      </header>

      {showVolumeWarning && (
        <p className="text-xs text-[var(--ink)] bg-[var(--attention-soft)] border border-[var(--attention)] rounded-[var(--radius-sm)] px-3 py-2.5">
          Data may not survive a redeploy. Check your volume.
        </p>
      )}

      {notice && (
        <p className="text-xs text-[var(--ink)] bg-[var(--highlight-soft)] border border-[var(--highlight)] rounded-[var(--radius-sm)] px-3 py-2.5">
          {notice}
        </p>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-8">
        {/* Preferences */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Preferences
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Daily minutes available
              </span>
              <Input
                type="number"
                min={10}
                max={480}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Weekly application target
              </span>
              <Input
                type="number"
                min={0}
                max={200}
                value={weeklyTarget}
                onChange={(e) => setWeeklyTarget(Number(e.target.value))}
              />
            </label>
          </div>

          <label className="block space-y-1 max-w-xs">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Theme
            </span>
            <Select
              value={theme}
              onChange={(e) =>
                setTheme(e.target.value as "light" | "dark" | "system")
              }
            >
              <option value="system">System default</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </label>
        </section>

        {/* Target Dates */}
        <section className="space-y-4 border-t border-[var(--hairline)] pt-6">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Target dates
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Optional. Shown gently on Today without pressure language.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Target to start applying
              </span>
              <Input
                type="date"
                value={targetApplyDate}
                onChange={(e) => setTargetApplyDate(e.target.value)}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Target job-ready
              </span>
              <Input
                type="date"
                value={targetReadyDate}
                onChange={(e) => setTargetReadyDate(e.target.value)}
              />
            </label>
          </div>
        </section>

        {/* Pause for a few days */}
        <section className="space-y-4 border-t border-[var(--hairline)] pt-6">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Pause for a few days
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              While paused, nothing is due and revisions shift forward. Your
              active-days count stays unchanged.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Pause start date
              </span>
              <Input
                type="date"
                value={pauseStartDate}
                onChange={(e) => setPauseStartDate(e.target.value)}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Pause end date
              </span>
              <Input
                type="date"
                value={pauseEndDate}
                onChange={(e) => setPauseEndDate(e.target.value)}
              />
            </label>
          </div>
          {(pauseStartDate || pauseEndDate) && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleClearPause}
            >
              End pause
            </Button>
          )}
        </section>

        {/* Calm Mode & Ambient Sound */}
        <section className="space-y-2 border-t border-[var(--hairline)] pt-6">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Motion and sound
          </h2>
          <div className="border-t border-[var(--hairline)]">
            <ListRow className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--ink)]">
                  Calm mode
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Static scene, no parallax, no daily reveal, simple crossfades.
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant={calmMode ? "primary" : "secondary"}
                onClick={() => toggleCalmMode(!calmMode)}
              >
                {calmMode ? "On" : "Off"}
              </Button>
            </ListRow>

            <ListRow className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--ink)]">
                  Ambient sound
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Soft wind and a single low tone on session completion. Off by
                  default.
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant={soundOn ? "primary" : "secondary"}
                onClick={() => toggleSound(!soundOn)}
              >
                {soundOn ? "On" : "Off"}
              </Button>
            </ListRow>
          </div>
        </section>

        {/* Letter to myself */}
        <section className="space-y-3 border-t border-[var(--hairline)] pt-6">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Letter to myself
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Why I&apos;m doing this and what I&apos;d tell myself on a bad
              day. Shown at the top of Rough day.
            </p>
          </div>
          <Textarea
            rows={4}
            maxLength={1000}
            value={letterToSelf}
            onChange={(e) => setLetterToSelf(e.target.value)}
            placeholder="Write a note to yourself for days like this..."
          />
          <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
            {letterToSelf.length} / 1000 characters
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Saving..." : "Save settings"}
          </Button>
          <Link
            href="/weekly-review"
            className="min-h-[44px] inline-flex items-center text-sm text-[var(--primary-text)] hover:underline"
          >
            Open weekly review
          </Link>
        </div>
      </form>

      {/* Data Section */}
      <section className="border-t border-[var(--hairline)] pt-6 space-y-2">
        <h2 className="text-base font-semibold text-[var(--ink)] mb-1">Data</h2>
        <p className="text-xs text-[var(--ink-muted)] tabular-nums">
          Last backup:{" "}
          {lastBackupAt ? lastBackupAt.slice(0, 10) : "No backup yet"}
          {backupOlderThan7Days
            ? " — consider downloading a fresh backup."
            : ""}
        </p>
        <div className="border-t border-[var(--hairline)]">
          <ListRow className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--ink)]">
                Download backup
              </div>
              <div className="text-xs text-[var(--ink-muted)]">
                Exports all data as a single JSON file.
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleDownloadBackup}
            >
              Download backup
            </Button>
          </ListRow>

          <ListRow className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--ink)]">
                Restore from backup
              </div>
              <div className="text-xs text-[var(--ink-muted)]">
                Imports a backup JSON file and replaces current data.
              </div>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleFileSelected}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                Restore from backup
              </Button>
            </div>
          </ListRow>

          <ListRow className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--ink)]">
                Clear activity, keep roadmap
              </div>
              <div className="text-xs text-[var(--ink-muted)]">
                Removes logs, sessions, problems, cards, gaps, revisions,
                debriefs, and mocks. Keeps your topics and roadmap items.
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setResetInput("");
                setResetMode("clear_activity");
              }}
            >
              Clear activity
            </Button>
          </ListRow>

          <ListRow className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--ink)]">
                Delete all data
              </div>
              <div className="text-xs text-[var(--ink-muted)]">
                Removes everything and returns Ascent to its first-run state.
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="attention"
              onClick={() => {
                setResetInput("");
                setResetMode("delete_all");
              }}
            >
              Delete all data
            </Button>
          </ListRow>
        </div>
      </section>

      {/* Account */}
      <section className="border-t border-[var(--hairline)] pt-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--ink)]">Session</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Sign out and clear cached data on this device.
          </p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={handleSignOut}>
          Sign out
        </Button>
      </section>

      {/* Restore Confirmation Sheet */}
      <Sheet
        open={pendingRestore !== null}
        onClose={() => setPendingRestore(null)}
        title="Restore from backup"
        subtitle={`Replace all current data with ${restoreFilename}?`}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink-muted)]">
            Your current topics, roadmap items, logs, and settings will be
            replaced by the contents of this backup file.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPendingRestore(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={restoring}
              onClick={handleConfirmRestore}
            >
              {restoring ? "Restoring..." : "Replace and restore"}
            </Button>
          </div>
        </div>
      </Sheet>

      {/* Reset Confirmation Sheet (Requires typing RESET, Cancel focused by default) */}
      <Sheet
        open={resetMode !== null}
        onClose={() => setResetMode(null)}
        title={
          resetMode === "delete_all"
            ? "Delete all data"
            : "Clear activity, keep roadmap"
        }
      >
        <div className="space-y-4">
          <div className="text-sm text-[var(--ink)] space-y-2 measure">
            {resetMode === "delete_all" ? (
              <p>
                This will permanently delete all topics, roadmap items, log
                entries, sessions, problem logs, cards, gap entries, revision
                schedules, applications, debriefs, and mock events, and reset
                settings to defaults.
              </p>
            ) : (
              <p>
                This will delete all log entries, sessions, problem logs, cards,
                gap entries, revision schedules, debriefs, and mock events.
                Mastery levels and item completion states will reset to not
                started. Your topics and roadmap items stay.
              </p>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleDownloadBackup}
          >
            Download backup first
          </Button>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Type RESET to confirm
            </span>
            <Input
              type="text"
              value={resetInput}
              onChange={(e) => setResetInput(e.target.value)}
              placeholder="RESET"
              autoComplete="off"
            />
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              ref={cancelBtnRef}
              type="button"
              variant="secondary"
              onClick={() => setResetMode(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={resetInput !== "RESET" || resetting}
              onClick={handleConfirmReset}
            >
              {resetting
                ? "Clearing..."
                : resetMode === "delete_all"
                ? "Delete all data"
                : "Clear activity"}
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
