"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Compass,
  Sparkles,
  ListTodo,
  Layers,
  Bookmark,
  BarChart2,
  Settings as SettingsIcon,
  Plus,
  Sun,
  Moon,
  Search,
  MoreHorizontal,
  Pin,
  PanelRight,
  X,
} from "lucide-react";
import { QuickGapModal } from "./QuickGapModal";
import { QuickLogModal } from "./QuickLogModal";
import { CommandPalette } from "./CommandPalette";
import { UndoToastProvider } from "./UndoToast";
import { Sheet } from "./ui/Sheet";
import { todayStr } from "@/lib/date";

export interface ContextPanelData {
  dueRevisionsCount: number;
  lastWeekFocus: string | null;
  letterExcerpt: string | null;
  targetApplyDate: string | null;
  isComebackMode: boolean;
  readinessPct: number;
}

const RAIL_ITEMS = [
  { href: "/", label: "Today", icon: Compass },
  { href: "/readiness", label: "Map", icon: Sparkles },
  { href: "/roadmap", label: "Roadmap", icon: ListTodo },
  { href: "/review", label: "Review", icon: Layers },
  { href: "/gaps", label: "Gaps", icon: Bookmark },
  { href: "/proof", label: "Proof", icon: BarChart2 },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

const MOBILE_TABS = [
  { href: "/", label: "Today", icon: Compass },
  { href: "/readiness", label: "Map", icon: Sparkles },
  { href: "/roadmap", label: "Roadmap", icon: ListTodo },
  { href: "/gaps", label: "Gaps", icon: Bookmark },
];

export function NavShell({
  children,
  signedIn = true,
  backupReminderDue = false,
  reviewDue = false,
  isComebackMode = false,
  contextData,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
  worldReadinessPct?: number;
  worldMilestones?: { id: string; kind: string }[];
  backupReminderDue?: boolean;
  reviewDue?: boolean;
  isComebackMode?: boolean;
  contextData?: ContextPanelData;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [gapModalOpen, setGapModalOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [railPinned, setRailPinned] = useState(false);
  const [railHovered, setRailHovered] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const lastKeyRef = useRef<string | null>(null);

  const railExpanded = railPinned || railHovered;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const stored = localStorage.getItem("ascent-theme");
    if (stored === "light" || stored === "dark") {
      document.documentElement.setAttribute("data-theme", stored);
      setTheme(stored);
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      setTheme("dark");
    }

    const pinned = localStorage.getItem("ascent-rail-pinned") === "true";
    setRailPinned(pinned);

    // Offline queue flush
    async function flushOfflineQueue() {
      if (!navigator.onLine) return;
      const raw = localStorage.getItem("ascent-offline-queue");
      if (!raw) return;
      let queue: { url: string; method: string; body: unknown }[] = [];
      try {
        queue = JSON.parse(raw);
      } catch {
        localStorage.removeItem("ascent-offline-queue");
        return;
      }
      if (!Array.isArray(queue) || queue.length === 0) return;

      const remaining = [];
      for (const item of queue) {
        try {
          const res = await fetch(item.url, {
            method: item.method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.body),
          });
          if (!res.ok) remaining.push(item);
        } catch {
          remaining.push(item);
        }
      }
      if (remaining.length === 0) {
        localStorage.removeItem("ascent-offline-queue");
      } else {
        localStorage.setItem("ascent-offline-queue", JSON.stringify(remaining));
      }
    }

    flushOfflineQueue();
    window.addEventListener("online", flushOfflineQueue);
    return () => window.removeEventListener("online", flushOfflineQueue);
  }, []);

  // Global keyboard shortcuts: Ctrl/Cmd+K, L, R, G then M
  useEffect(() => {
    if (!signedIn) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (lastKeyRef.current === "g" && key === "m") {
        e.preventDefault();
        lastKeyRef.current = null;
        router.push("/readiness");
        return;
      }
      lastKeyRef.current = key;
      window.setTimeout(() => {
        if (lastKeyRef.current === key) lastKeyRef.current = null;
      }, 900);

      if (key === "l") {
        e.preventDefault();
        setLogModalOpen(true);
      } else if (key === "r") {
        e.preventDefault();
        router.push("/review");
      } else if (key === "?") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [signedIn, router]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("ascent-theme", next);
  }

  function togglePinRail() {
    const next = !railPinned;
    setRailPinned(next);
    localStorage.setItem("ascent-rail-pinned", next ? "true" : "false");
  }

  async function handleTakeRestDay() {
    const today = todayStr();
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pauseStartDate: today, pauseEndDate: today }),
    });
    router.refresh();
  }

  if (!signedIn) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-12 pb-12">
          {children}
        </main>
      </div>
    );
  }

  return (
    <UndoToastProvider>
      <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text)]">
        {/* Desktop / Tablet Left Rail (72px collapsed, 232px expanded on hover or pin) */}
        <aside
          onMouseEnter={() => setRailHovered(true)}
          onMouseLeave={() => setRailHovered(false)}
          style={{ width: railExpanded ? 232 : 72 }}
          className="hidden md:flex fixed left-0 top-0 bottom-0 z-30 flex-col justify-between bg-[var(--raised)] border-r border-[var(--line)] transition-[width] duration-150 ease-out overflow-hidden shrink-0"
        >
          <div className="flex flex-col gap-1 p-3">
            <div className="flex items-center justify-between h-11 px-2 mb-2">
              <Link
                href="/"
                className="font-display font-semibold text-[17px] text-[var(--text)] whitespace-nowrap"
              >
                {railExpanded ? "Ascent" : "A"}
              </Link>
              {railExpanded && (
                <button
                  type="button"
                  onClick={togglePinRail}
                  aria-label={railPinned ? "Unpin sidebar" : "Pin sidebar"}
                  className={`min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-[var(--radius-sm)] ${
                    railPinned
                      ? "text-[var(--primary-text)]"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  <Pin className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <nav aria-label="Primary" className="flex flex-col gap-1">
              {RAIL_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                const showReviewDot =
                  item.href === "/review" && reviewDue && !isComebackMode;
                const showBackupDot =
                  item.href === "/settings" && backupReminderDue;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={!railExpanded ? item.label : undefined}
                    className={`relative min-h-[44px] px-3 rounded-[var(--radius-sm)] flex items-center gap-3 whitespace-nowrap transition-colors ${
                      active
                        ? "bg-[var(--raised-2)] text-[var(--text)] font-medium"
                        : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--raised-2)]/60"
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        active ? "text-[var(--primary-text)]" : ""
                      }`}
                      strokeWidth={1.5}
                    />
                    {railExpanded && (
                      <span className="text-[14px]">{item.label}</span>
                    )}
                    {(showReviewDot || showBackupDot) && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2.5 left-7 w-2 h-2 rounded-full bg-[var(--attention)]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="p-3 border-t border-[var(--line)] flex flex-col gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="min-h-[44px] px-3 rounded-[var(--radius-sm)] flex items-center gap-3 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--raised-2)] whitespace-nowrap"
            >
              {theme === "dark" ? (
                <Sun className="w-5 h-5 shrink-0" strokeWidth={1.5} />
              ) : (
                <Moon className="w-5 h-5 shrink-0" strokeWidth={1.5} />
              )}
              {railExpanded && (
                <span className="text-[14px]">
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="min-h-[44px] px-3 rounded-[var(--radius-sm)] flex items-center gap-3 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--raised-2)] whitespace-nowrap"
            >
              <Search className="w-5 h-5 shrink-0" strokeWidth={1.5} />
              {railExpanded && (
                <span className="text-[14px] flex-1 text-left">Search</span>
              )}
              {railExpanded && (
                <span className="text-[12px] text-[var(--muted)]">Ctrl K</span>
              )}
            </button>
          </div>
        </aside>

        {/* Mobile Top Header (<768px) */}
        <header className="md:hidden fixed top-0 inset-x-0 z-30 h-14 px-4 flex items-center justify-between bg-[var(--bg)] border-b border-[var(--line)]">
          <Link
            href="/"
            className="font-display font-semibold text-[17px] text-[var(--text)]"
          >
            Ascent
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search or command palette"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--text)]"
            >
              <Search className="w-5 h-5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--text)]"
            >
              {theme === "dark" ? (
                <Sun className="w-5 h-5" strokeWidth={1.5} />
              ) : (
                <Moon className="w-5 h-5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </header>

        {/* Main Column Wrapper */}
        <div
          style={{ marginLeft: undefined }}
          className={`flex-1 flex min-w-0 pt-14 md:pt-0 transition-[padding] duration-150 ${
            railPinned ? "md:pl-[232px]" : "md:pl-[72px]"
          }`}
        >
          <main className="flex-1 min-w-0 flex justify-center px-4 sm:px-6 lg:px-8 pt-6 pb-36 md:pb-24">
            <div className="w-full max-w-[760px] min-w-0">{children}</div>
          </main>

          {/* Right Context Panel (sticky on >= 1200px / xl) */}
          {contextData && (
            <aside className="hidden xl:block w-[360px] shrink-0 border-l border-[var(--line)] bg-[var(--raised)] sticky top-0 h-screen overflow-y-auto p-6">
              <ContextPanelContent
                data={contextData}
                onOpenMap={() => router.push("/readiness")}
                onStartReview={() => router.push("/review")}
              />
            </aside>
          )}
        </div>

        {/* Tablet Context Drawer Button (768px - 1199px) */}
        {contextData && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open context panel"
            className="hidden md:inline-flex xl:hidden fixed top-4 right-4 z-30 min-w-[44px] min-h-[44px] items-center justify-center rounded-[var(--radius-sm)] bg-[var(--raised)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)]"
          >
            <PanelRight className="w-5 h-5" strokeWidth={1.5} />
          </button>
        )}

        {/* Tablet Right Drawer */}
        {drawerOpen && contextData && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/50"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <div className="w-[340px] max-w-full bg-[var(--raised)] border-l border-[var(--line)] h-full overflow-y-auto p-6 space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-[17px] font-semibold">
                  Flight context
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close context panel"
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--text)]"
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>
              <ContextPanelContent
                data={contextData}
                onOpenMap={() => {
                  setDrawerOpen(false);
                  router.push("/readiness");
                }}
                onStartReview={() => {
                  setDrawerOpen(false);
                  router.push("/review");
                }}
              />
            </div>
          </div>
        )}

        {/* Docked slim Quick Log bar on laptop/desktop */}
        <div
          className={`hidden md:flex fixed bottom-4 z-30 justify-center pointer-events-none right-0 ${
            railPinned ? "left-[232px]" : "left-[72px]"
          } ${contextData ? "xl:right-[360px]" : ""}`}
        >
          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="pointer-events-auto min-h-[44px] px-4 rounded-full bg-[var(--raised)] border border-[var(--line)] text-[14px] text-[var(--muted)] hover:text-[var(--text)] flex items-center gap-3"
          >
            <Plus className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />
            <span>Log what you did</span>
            <span className="text-[12px] px-1.5 py-0.5 rounded bg-[var(--raised-2)] border border-[var(--line)]">
              L
            </span>
          </button>
        </div>

        {/* Mobile Round Log Button above bottom tab bar */}
        <button
          type="button"
          onClick={() => setLogModalOpen(true)}
          aria-label="Quick log work"
          style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom, 0px))" }}
          className="md:hidden fixed right-4 z-40 w-12 h-12 rounded-full bg-[var(--primary)] text-[var(--ink-on-accent)] inline-flex items-center justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-5 h-5" strokeWidth={2} />
        </button>

        {/* Mobile Bottom Tab Bar (64px + safe area) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--line)] bg-[var(--raised)] pb-safe"
        >
          <div className="grid grid-cols-5 items-center h-16 max-w-lg mx-auto">
            {MOBILE_TABS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[12px] ${
                    active
                      ? "text-[var(--primary-text)] font-medium"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="min-h-[44px] flex flex-col items-center justify-center gap-1 text-[12px] text-[var(--muted)]"
            >
              <MoreHorizontal className="w-5 h-5" strokeWidth={1.5} />
              <span>More</span>
            </button>
          </div>
        </nav>

        {/* Mobile More Sheet */}
        <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
          <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
            {[
              { href: "/review", label: "Review" },
              { href: "/proof", label: "Proof wall" },
              { href: "/weekly-review", label: "Weekly review" },
              { href: "/logs", label: "Log history" },
              { href: "/settings", label: "Settings" },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMoreOpen(false)}
                className="min-h-[48px] flex items-center justify-between text-[15px] text-[var(--text)]"
              >
                <span>{link.label}</span>
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setGapModalOpen(true);
              }}
              className="w-full min-h-[48px] flex items-center text-[15px] text-[var(--primary-text)]"
            >
              Log a gap
            </button>
          </div>
        </Sheet>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onOpenLog={() => setLogModalOpen(true)}
          onOpenGap={() => setGapModalOpen(true)}
          onToggleTheme={toggleTheme}
          onTakeRestDay={handleTakeRestDay}
        />
        <QuickLogModal
          open={logModalOpen}
          onClose={() => setLogModalOpen(false)}
        />
        <QuickGapModal
          open={gapModalOpen}
          onClose={() => setGapModalOpen(false)}
        />
      </div>
    </UndoToastProvider>
  );
}

function ContextPanelContent({
  data,
  onOpenMap,
  onStartReview,
}: {
  data: ContextPanelData;
  onOpenMap: () => void;
  onStartReview: () => void;
}) {
  return (
    <div className="space-y-6">
      {!data.isComebackMode && (
        <section className="space-y-2 pb-6 border-b border-[var(--line)]">
          <div className="text-[12px] text-[var(--muted)]">Due revisions</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-[28px] font-semibold text-[var(--text)] tabular-nums">
              {data.dueRevisionsCount}
            </span>
            <button
              type="button"
              onClick={onStartReview}
              className="min-h-[44px] px-3 rounded-[var(--radius-sm)] bg-[var(--raised-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            >
              Start review
            </button>
          </div>
        </section>
      )}

      {/* Mini Constellation preview */}
      <section className="space-y-2 pb-6 border-b border-[var(--line)]">
        <div className="flex items-center justify-between">
          <span className="text-[12px] text-[var(--muted)]">Constellation</span>
          <button
            type="button"
            onClick={onOpenMap}
            className="text-[12px] text-[var(--primary-text)] hover:underline"
          >
            Open map
          </button>
        </div>
        <button
          type="button"
          onClick={onOpenMap}
          aria-label="Open constellation map"
          className="w-full h-32 rounded-[var(--radius-lg)] bg-[var(--bg)] border border-[var(--line)] overflow-hidden block"
        >
          <svg viewBox="0 0 300 120" className="w-full h-full">
            <line x1="48" y1="78" x2="108" y2="52" stroke="var(--line)" strokeWidth="1.2" />
            <line x1="108" y1="52" x2="168" y2="66" stroke="var(--line)" strokeWidth="1.2" />
            <line x1="168" y1="66" x2="232" y2="38" stroke="var(--line)" strokeWidth="1.2" />
            <circle cx="48" cy="78" r="5" fill="var(--dim-star)" />
            <circle cx="108" cy="52" r="7" fill="var(--primary)" />
            <circle cx="168" cy="66" r="6" fill="var(--mastered)" />
            <circle cx="232" cy="38" r="8" fill="var(--highlight)" />
            <circle cx="232" cy="38" r="13" fill="none" stroke="var(--primary)" strokeOpacity="0.45" strokeWidth="1" />
          </svg>
        </button>
      </section>

      {data.lastWeekFocus && (
        <section className="space-y-1 pb-6 border-b border-[var(--line)]">
          <div className="text-[12px] text-[var(--muted)]">Weekly focus</div>
          <p className="text-[15px] text-[var(--text)] measure">
            {data.lastWeekFocus}
          </p>
        </section>
      )}

      {data.letterExcerpt && (
        <section className="space-y-1 pb-6 border-b border-[var(--line)]">
          <div className="text-[12px] text-[var(--muted)]">Note to self</div>
          <p className="text-[14px] text-[var(--muted)] measure line-clamp-3">
            {data.letterExcerpt}
          </p>
        </section>
      )}

      {data.targetApplyDate && (
        <section className="space-y-1">
          <div className="text-[12px] text-[var(--muted)]">Applications</div>
          <p className="text-[15px] text-[var(--text)] tabular-nums">
            Target date: {data.targetApplyDate}
          </p>
        </section>
      )}
    </div>
  );
}
