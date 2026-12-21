"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Compass,
  Sparkles,
  ListTodo,
  Layers,
  Bookmark,
  BarChart2,
  Settings,
  Plus,
  Sun,
  Moon,
  Calendar,
  PauseCircle,
  BookOpen,
} from "lucide-react";

interface PaletteItem {
  id: string;
  group: "Actions" | "Go to" | "Roadmap items" | "Topics";
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenLog: () => void;
  onOpenGap: () => void;
  onToggleTheme: () => void;
  onTakeRestDay: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenLog,
  onOpenGap,
  onToggleTheme,
  onTakeRestDay,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [dynamicItems, setDynamicItems] = useState<PaletteItem[]>([]);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    setShowShortcuts(false);
    setTimeout(() => inputRef.current?.focus(), 20);

    fetch("/api/roadmap")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const rows: PaletteItem[] = [];
        for (const t of d.topics ?? []) {
          rows.push({
            id: `topic-${t.id}`,
            group: "Topics",
            label: t.name,
            hint: t.category,
            icon: Sparkles,
            onSelect: () => {
              onClose();
              router.push(`/readiness/${t.id}`);
            },
          });
        }
        for (const it of (d.items ?? []).slice(0, 40)) {
          rows.push({
            id: `item-${it.id}`,
            group: "Roadmap items",
            label: it.title,
            hint: it.type,
            icon: BookOpen,
            onSelect: () => {
              onClose();
              router.push("/roadmap");
            },
          });
        }
        setDynamicItems(rows);
      })
      .catch(() => {});
  }, [open, onClose, router]);

  const staticItems = useMemo<PaletteItem[]>(
    () => [
      {
        id: "act-log",
        group: "Actions",
        label: "Log session",
        hint: "L",
        icon: Plus,
        onSelect: () => {
          onClose();
          onOpenLog();
        },
      },
      {
        id: "act-review",
        group: "Actions",
        label: "Start review",
        hint: "R",
        icon: Layers,
        onSelect: () => {
          onClose();
          router.push("/review");
        },
      },
      {
        id: "act-gap",
        group: "Actions",
        label: "Add gap",
        icon: Bookmark,
        onSelect: () => {
          onClose();
          onOpenGap();
        },
      },
      {
        id: "act-rest",
        group: "Actions",
        label: "Take a rest day",
        icon: PauseCircle,
        onSelect: () => {
          onClose();
          onTakeRestDay();
        },
      },
      {
        id: "act-weekly",
        group: "Actions",
        label: "Open weekly review",
        icon: Calendar,
        onSelect: () => {
          onClose();
          router.push("/weekly-review");
        },
      },
      {
        id: "act-theme",
        group: "Actions",
        label: "Switch theme",
        icon: Sun,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: "act-shortcuts",
        group: "Actions",
        label: "Show keyboard shortcuts",
        hint: "?",
        icon: Moon,
        onSelect: () => {
          setShowShortcuts(true);
        },
      },
      {
        id: "go-today",
        group: "Go to",
        label: "Today",
        icon: Compass,
        onSelect: () => {
          onClose();
          router.push("/");
        },
      },
      {
        id: "go-map",
        group: "Go to",
        label: "Constellation map",
        hint: "G M",
        icon: Sparkles,
        onSelect: () => {
          onClose();
          router.push("/readiness");
        },
      },
      {
        id: "go-roadmap",
        group: "Go to",
        label: "Roadmap",
        icon: ListTodo,
        onSelect: () => {
          onClose();
          router.push("/roadmap");
        },
      },
      {
        id: "go-gaps",
        group: "Go to",
        label: "Gap log",
        icon: Bookmark,
        onSelect: () => {
          onClose();
          router.push("/gaps");
        },
      },
      {
        id: "go-proof",
        group: "Go to",
        label: "Proof wall",
        icon: BarChart2,
        onSelect: () => {
          onClose();
          router.push("/proof");
        },
      },
      {
        id: "go-settings",
        group: "Go to",
        label: "Settings",
        icon: Settings,
        onSelect: () => {
          onClose();
          router.push("/settings");
        },
      },
    ],
    [onClose, onOpenGap, onOpenLog, onTakeRestDay, onToggleTheme, router]
  );

  const filtered = useMemo(() => {
    const all = [...staticItems, ...dynamicItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 14);
    return all
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          (item.hint ?? "").toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [staticItems, dynamicItems, query]);

  if (!open) return null;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].onSelect();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{ boxShadow: "var(--shadow-soft)" }}
        className="w-full max-w-[640px] rounded-[var(--radius-xl)] bg-[var(--raised)] border border-[var(--line)] overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 h-14 border-b border-[var(--line)]">
          <Search className="w-4 h-4 text-[var(--muted)] shrink-0" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
              setShowShortcuts(false);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search actions, pages, topics, or items"
            className="flex-1 bg-transparent text-[15px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[12px] text-[var(--muted)] px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--line)]"
          >
            Esc
          </button>
        </div>

        {showShortcuts ? (
          <div className="p-4 space-y-2 text-[14px]">
            <p className="font-medium text-[var(--text)] mb-2">Keyboard shortcuts</p>
            <div className="flex justify-between py-1 border-b border-[var(--line)]">
              <span className="text-[var(--muted)]">Command palette</span>
              <span className="text-[var(--text)] tabular-nums">Ctrl/Cmd + K</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--line)]">
              <span className="text-[var(--muted)]">Quick log</span>
              <span className="text-[var(--text)]">L</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--line)]">
              <span className="text-[var(--muted)]">Open review</span>
              <span className="text-[var(--text)]">R</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--line)]">
              <span className="text-[var(--muted)]">Go to Constellation map</span>
              <span className="text-[var(--text)]">G then M</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--muted)]">Show shortcuts</span>
              <span className="text-[var(--text)]">?</span>
            </div>
          </div>
        ) : (
          <div className="max-h-[55vh] overflow-y-auto p-2">
            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-[14px] text-[var(--muted)]">
                No matching actions or items.
              </p>
            ) : (
              filtered.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] flex items-center justify-between gap-3 text-left transition-colors ${
                      active
                        ? "bg-[var(--raised-2)] text-[var(--text)]"
                        : "text-[var(--text)] hover:bg-[var(--raised-2)]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-4 h-4 text-[var(--muted)] shrink-0"
                        strokeWidth={1.5}
                      />
                      <span className="text-[15px] truncate">{item.label}</span>
                      <span className="text-[12px] text-[var(--muted)] shrink-0">
                        {item.group}
                      </span>
                    </div>
                    {item.hint && (
                      <span className="text-[12px] text-[var(--muted)] px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--line)] shrink-0">
                        {item.hint}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
