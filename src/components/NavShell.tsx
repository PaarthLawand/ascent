"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Compass,
  Mountain,
  ListTodo,
  Bookmark,
  BarChart2,
  Plus,
  Sun,
  Moon,
  Settings as SettingsIcon,
} from "lucide-react";
import { QuickGapModal } from "./QuickGapModal";
import { QuickLogModal } from "./QuickLogModal";
import { UndoToastProvider } from "./UndoToast";
import { WorldScene, type WorldFlag } from "./WorldScene";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Compass },
  { href: "/roadmap", label: "Roadmap", icon: ListTodo },
  { href: "/readiness", label: "Map", icon: Mountain },
  { href: "/gaps", label: "Gaps", icon: Bookmark },
  { href: "/proof", label: "Proof", icon: BarChart2 },
];

export function NavShell({
  children,
  signedIn = true,
  worldReadinessPct = 0,
  worldMilestones = [],
  backupReminderDue = false,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
  worldReadinessPct?: number;
  worldMilestones?: WorldFlag[];
  backupReminderDue?: boolean;
}) {
  const pathname = usePathname();
  const [gapModalOpen, setGapModalOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const stored = localStorage.getItem("ascent-theme");
    if (stored === "light" || stored === "dark") {
      document.documentElement.setAttribute("data-theme", stored);
      setTheme(stored);
    } else {
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      setTheme(prefersDark ? "dark" : "light");
    }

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

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("ascent-theme", next);
  }

  return (
    <UndoToastProvider>
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--ink)] relative">
      {/* Persistent mountain world behind every route */}
      <WorldScene
        readinessPct={worldReadinessPct}
        milestones={worldMilestones}
      />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--background)]/92">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center font-display font-semibold text-base text-[var(--ink)] shrink-0"
          >
            Ascent
          </Link>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[44px] inline-flex items-center px-3 rounded-[var(--radius-md)] text-sm transition-colors ${
                    active
                      ? "bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setGapModalOpen(true)}
              className="min-h-[44px] px-3 rounded-[var(--radius-md)] text-xs sm:text-sm font-medium text-[var(--primary-text)] hover:underline transition-colors"
            >
              Log gap
            </button>

            <Link
              href="/settings"
              aria-label="Settings"
              className="relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
            >
              <SettingsIcon className="w-4 h-4" strokeWidth={1.75} />
              {signedIn && backupReminderDue && (
                <span
                  aria-label="Backup reminder"
                  className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--attention)]"
                />
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content (extra bottom space so floating Log never overlaps rows) */}
      <main className="relative z-10 flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 pt-6 pb-36 md:pb-24">
        {children}
      </main>

      {/* Single Clear Floating Quick-Log Action */}
      {signedIn && (
        <button
          type="button"
          onClick={() => setLogModalOpen(true)}
          aria-label="Quick log work"
          style={{ bottom: "calc(5rem + env(safe-area-inset-bottom, 0px))" }}
          className="fixed right-4 md:right-8 md:bottom-8 z-40 min-h-[48px] px-4 rounded-full bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold text-sm inline-flex items-center gap-2 border border-[var(--hairline)] shadow-sm hover:opacity-95 transition-transform active:scale-[0.97]"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          <span>Log</span>
        </button>
      )}

      {/* Mobile Bottom Nav */}
      {signedIn && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--hairline)] bg-[var(--surface)] pb-safe"
        >
          <div className="grid grid-cols-5 items-center h-16 max-w-lg mx-auto">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-xs ${
                    active
                      ? "text-[var(--primary-text)] font-semibold"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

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
