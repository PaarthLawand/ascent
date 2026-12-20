"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GripVertical,
  Trash2,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Edit3,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  CATEGORIES,
  type Category,
  type RoadmapItemType,
  type RoadmapStatus,
} from "@/db/schema";
import { parseBulkRoadmap } from "@/lib/roadmapParser";
import { DidItStickModal } from "./DidItStickModal";
import { Button } from "./ui/Button";
import { Input, Select, Textarea } from "./ui/Input";
import { ListRow } from "./ui/ListRow";
import { Sheet } from "./ui/Sheet";
import { useUndoToast } from "./UndoToast";

export interface RoadmapTopicDTO {
  id: number;
  name: string;
  category: Category;
  parentTopicId: number | null;
  orderIndex: number;
  isActive: boolean;
  masteryLevel: number;
  weight: number;
}

export interface RoadmapItemDTO {
  id: number;
  topicId: number;
  title: string;
  resourceName: string | null;
  resourceUrl: string | null;
  type: RoadmapItemType;
  orderIndex: number;
  status: RoadmapStatus;
  estimatedMinutes: number | null;
  notes: string | null;
  stoppedAt: string | null;
  deferredDate: string | null;
}

interface RoadmapClientProps {
  initialTopics: RoadmapTopicDTO[];
  initialItems: RoadmapItemDTO[];
}

export function RoadmapClient({
  initialTopics,
  initialItems,
}: RoadmapClientProps) {
  const router = useRouter();
  const { showToast } = useUndoToast();
  const [topics, setTopics] = useState<RoadmapTopicDTO[]>(initialTopics);
  const [items, setItems] = useState<RoadmapItemDTO[]>(initialItems);

  const [categoryFilter, setCategoryFilter] = useState<"All" | Category>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeWarning, setActiveWarning] = useState<string | null>(null);
  const [collapsedTopics, setCollapsedTopics] = useState<Set<number>>(
    () => new Set()
  );

  // Existing Reset button stays completely intact
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [showNewTopic, setShowNewTopic] = useState(false);
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicCategory, setNewTopicCategory] = useState<Category>("DSA");
  const [newTopicParent, setNewTopicParent] = useState<string>("");

  const [editingTopicId, setEditingTopicId] = useState<number | null>(null);
  const [editTopicName, setEditTopicName] = useState("");

  const [addingItemTopicId, setAddingItemTopicId] = useState<number | null>(
    null
  );
  const [itemTitle, setItemTitle] = useState("");
  const [itemResource, setItemResource] = useState("");
  const [itemUrl, setItemUrl] = useState("");
  const [itemType, setItemType] = useState<RoadmapItemType>("learn");
  const [itemEstMin, setItemEstMin] = useState<string>("25");

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemTitle, setEditItemTitle] = useState("");
  const [editItemResource, setEditItemResource] = useState("");
  const [editItemUrl, setEditItemUrl] = useState("");
  const [editItemType, setEditItemType] = useState<RoadmapItemType>("learn");
  const [editItemMin, setEditItemMin] = useState<string>("");
  const [editItemNotes, setEditItemNotes] = useState<string>("");
  const [editItemStoppedAt, setEditItemStoppedAt] = useState<string>("");

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [importing, setImporting] = useState(false);

  const [dragTopicId, setDragTopicId] = useState<number | null>(null);
  const [dragItemId, setDragItemId] = useState<number | null>(null);

  const [stickItem, setStickItem] = useState<RoadmapItemDTO | null>(null);

  const parsedPreview = useMemo(() => parseBulkRoadmap(bulkText), [bulkText]);
  const activeTopics = useMemo(
    () => topics.filter((t) => t.isActive),
    [topics]
  );

  const visibleTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      if (categoryFilter !== "All" && t.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      if (t.name.toLowerCase().includes(q)) return true;
      return items.some(
        (i) =>
          i.topicId === t.id &&
          (i.title.toLowerCase().includes(q) ||
            (i.notes ?? "").toLowerCase().includes(q) ||
            (i.resourceName ?? "").toLowerCase().includes(q))
      );
    });
  }, [topics, items, categoryFilter, searchQuery]);

  function toggleCollapse(topicId: number) {
    setCollapsedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  }

  async function refreshRoadmap() {
    const res = await fetch("/api/roadmap");
    const data = await res.json();
    setTopics(data.topics ?? []);
    setItems(data.items ?? []);
    router.refresh();
  }

  async function handleToggleActiveTopic(topic: RoadmapTopicDTO) {
    setActiveWarning(null);
    const nextActive = !topic.isActive;
    const res = await fetch(`/api/roadmap/topics/${topic.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    if (res.status === 409) {
      const data = await res.json().catch(() => ({}));
      setActiveWarning(
        data.error ||
          "You already have 3 active topics. Pause one first before activating another."
      );
      return;
    }
    if (res.ok) {
      setTopics((prev) =>
        prev.map((t) =>
          t.id === topic.id ? { ...t, isActive: nextActive } : t
        )
      );
      router.refresh();
    }
  }

  async function handleApplyTemplate() {
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "apply_template" }),
    });
    await refreshRoadmap();
  }

  async function handleResetRoadmap() {
    setResetting(true);
    try {
      await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_roadmap" }),
      });
      setConfirmReset(false);
      setCollapsedTopics(new Set());
      setCategoryFilter("All");
      await refreshRoadmap();
    } finally {
      setResetting(false);
    }
  }

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!newTopicName.trim()) return;
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_topic",
        name: newTopicName,
        category: newTopicCategory,
        parentTopicId: newTopicParent ? Number(newTopicParent) : null,
      }),
    });
    setNewTopicName("");
    setNewTopicParent("");
    setShowNewTopic(false);
    await refreshRoadmap();
  }

  async function handleRenameTopic(topicId: number) {
    if (!editTopicName.trim()) {
      setEditingTopicId(null);
      return;
    }
    const prevTopic = topics.find((t) => t.id === topicId);
    await fetch(`/api/roadmap/topics/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editTopicName }),
    });
    setEditingTopicId(null);
    await refreshRoadmap();
    if (prevTopic) {
      showToast("Topic renamed", async () => {
        await fetch(`/api/roadmap/topics/${topicId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: prevTopic.name }),
        });
        await refreshRoadmap();
      });
    }
  }

  async function handleDeleteTopic(topicId: number) {
    await fetch(`/api/roadmap/topics/${topicId}`, { method: "DELETE" });
    await refreshRoadmap();
    showToast("Topic deleted");
  }

  async function handleCreateItem(e: React.FormEvent, topicId: number) {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_item",
        topicId,
        title: itemTitle,
        resourceName: itemResource || null,
        resourceUrl: itemUrl || null,
        type: itemType,
        estimatedMinutes: itemEstMin ? Number(itemEstMin) : null,
      }),
    });
    setItemTitle("");
    setItemResource("");
    setItemUrl("");
    setAddingItemTopicId(null);
    await refreshRoadmap();
  }

  function startEditItem(item: RoadmapItemDTO) {
    setEditingItemId(item.id);
    setEditItemTitle(item.title);
    setEditItemResource(item.resourceName ?? "");
    setEditItemUrl(item.resourceUrl ?? "");
    setEditItemType(item.type);
    setEditItemMin(item.estimatedMinutes ? String(item.estimatedMinutes) : "");
    setEditItemNotes(item.notes ?? "");
    setEditItemStoppedAt(item.stoppedAt ?? "");
  }

  async function handleSaveItemEdit(e: React.FormEvent, itemId: number) {
    e.preventDefault();
    if (!editItemTitle.trim()) return;
    const prev = items.find((i) => i.id === itemId);
    await fetch(`/api/roadmap/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editItemTitle,
        resourceName: editItemResource || null,
        resourceUrl: editItemUrl || null,
        type: editItemType,
        estimatedMinutes: editItemMin ? Number(editItemMin) : null,
        notes: editItemNotes || null,
        stoppedAt: editItemStoppedAt || null,
      }),
    });
    setEditingItemId(null);
    await refreshRoadmap();
    if (prev) {
      showToast("Item updated", async () => {
        await fetch(`/api/roadmap/items/${itemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: prev.title,
            resourceName: prev.resourceName,
            resourceUrl: prev.resourceUrl,
            type: prev.type,
            estimatedMinutes: prev.estimatedMinutes,
            notes: prev.notes,
            stoppedAt: prev.stoppedAt,
          }),
        });
        await refreshRoadmap();
      });
    }
  }

  async function handleMoveItemLater(item: RoadmapItemDTO) {
    await fetch(`/api/roadmap/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moveToLater: true }),
    });
    await refreshRoadmap();
    showToast("Moved down the roadmap");
  }

  async function handleSetStatus(
    item: RoadmapItemDTO,
    nextStatus: RoadmapStatus
  ) {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, status: nextStatus } : i))
    );
    await fetch(`/api/roadmap/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (nextStatus === "done" && item.status !== "done") {
      setStickItem(item);
    }
    router.refresh();
  }

  async function handleDeleteItem(item: RoadmapItemDTO) {
    await fetch(`/api/roadmap/items/${item.id}`, { method: "DELETE" });
    await refreshRoadmap();
    showToast("Item deleted", async () => {
      await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_item",
          topicId: item.topicId,
          title: item.title,
          resourceName: item.resourceName,
          resourceUrl: item.resourceUrl,
          type: item.type,
          estimatedMinutes: item.estimatedMinutes,
        }),
      });
      await refreshRoadmap();
    });
  }

  async function moveTopic(topicId: number, direction: -1 | 1) {
    const idx = topics.findIndex((t) => t.id === topicId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= topics.length) return;
    const next = [...topics];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    setTopics(next);
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder_topics",
        orderedIds: next.map((t) => t.id),
      }),
    });
  }

  async function dropTopicOn(targetTopicId: number) {
    if (dragTopicId === null || dragTopicId === targetTopicId) return;
    const fromIdx = topics.findIndex((t) => t.id === dragTopicId);
    const toIdx = topics.findIndex((t) => t.id === targetTopicId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...topics];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setTopics(next);
    setDragTopicId(null);
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder_topics",
        orderedIds: next.map((t) => t.id),
      }),
    });
  }

  async function moveItem(
    topicId: number,
    itemId: number,
    direction: -1 | 1
  ) {
    const topicItems = items.filter((i) => i.topicId === topicId);
    const idx = topicItems.findIndex((i) => i.id === itemId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= topicItems.length) return;
    const nextTopicItems = [...topicItems];
    [nextTopicItems[idx], nextTopicItems[swapIdx]] = [
      nextTopicItems[swapIdx],
      nextTopicItems[idx],
    ];
    const otherItems = items.filter((i) => i.topicId !== topicId);
    setItems([...otherItems, ...nextTopicItems]);
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder_items",
        orderedIds: nextTopicItems.map((i) => i.id),
      }),
    });
  }

  async function dropItemOn(topicId: number, targetItemId: number) {
    if (dragItemId === null || dragItemId === targetItemId) return;
    const topicItems = items.filter((i) => i.topicId === topicId);
    const fromIdx = topicItems.findIndex((i) => i.id === dragItemId);
    const toIdx = topicItems.findIndex((i) => i.id === targetItemId);
    if (fromIdx < 0 || toIdx < 0) return;
    const nextTopicItems = [...topicItems];
    const [moved] = nextTopicItems.splice(fromIdx, 1);
    nextTopicItems.splice(toIdx, 0, moved);
    const otherItems = items.filter((i) => i.topicId !== topicId);
    setItems([...otherItems, ...nextTopicItems]);
    setDragItemId(null);
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder_items",
        orderedIds: nextTopicItems.map((i) => i.id),
      }),
    });
  }

  async function handleBulkImport() {
    if (parsedPreview.length === 0) return;
    setImporting(true);
    try {
      await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk_import",
          topics: parsedPreview,
        }),
      });
      setBulkText("");
      setBulkOpen(false);
      await refreshRoadmap();
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
            My roadmap
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-0.5">
            Your topics, your resources, your order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setBulkOpen(true)}
          >
            Bulk import
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => setShowNewTopic(true)}
          >
            Add topic
          </Button>
          {topics.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setConfirmReset((v) => !v)}
            >
              Reset
            </Button>
          )}
        </div>
      </header>

      {/* Active Topics Chips (max 3) */}
      {topics.length > 0 && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Active for Today ({activeTopics.length} of 3):
            </span>
            {activeTopics.length === 0 ? (
              <span className="text-xs text-[var(--ink-muted)]">
                Toggle Active on up to 3 topics below.
              </span>
            ) : (
              activeTopics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleToggleActiveTopic(t)}
                  className="min-h-[44px] px-3 rounded-full bg-[var(--primary)] text-[var(--ink-on-accent)] text-xs font-semibold inline-flex items-center gap-2"
                >
                  <span>{t.name}</span>
                  <span className="opacity-70">×</span>
                </button>
              ))
            )}
          </div>

          {activeWarning && (
            <p className="text-xs text-[var(--ink)] bg-[var(--attention-soft)] border border-[var(--attention)] rounded-[var(--radius-sm)] px-3 py-2">
              {activeWarning}
            </p>
          )}
        </section>
      )}

      {/* Existing Reset Confirmation (kept unchanged) */}
      {confirmReset && (
        <section className="rounded-[var(--radius-lg)] bg-[var(--attention-soft)] border border-[var(--attention)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="measure">
            <p className="text-sm font-medium text-[var(--ink)]">
              Start fresh with a blank roadmap?
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Removes current topics and roadmap items. Your daily logs and
              proof wall stay intact.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="attention"
              disabled={resetting}
              onClick={handleResetRoadmap}
            >
              {resetting ? "Clearing..." : "Clear roadmap"}
            </Button>
          </div>
        </section>
      )}

      {/* New Topic Form */}
      {showNewTopic && (
        <form
          onSubmit={handleCreateTopic}
          className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              type="text"
              autoFocus
              required
              placeholder="Topic name"
              value={newTopicName}
              onChange={(e) => setNewTopicName(e.target.value)}
            />
            <Select
              value={newTopicCategory}
              onChange={(e) => setNewTopicCategory(e.target.value as Category)}
            >
              <option value="DSA">DSA</option>
              <option value="CS Fundamentals">CS Fundamentals</option>
              <option value="Dev/Projects">Dev/Projects</option>
              <option value="Career">Career</option>
            </Select>
            <Select
              value={newTopicParent}
              onChange={(e) => setNewTopicParent(e.target.value)}
            >
              <option value="">Top-level topic</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  Nest under: {t.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowNewTopic(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary">
              Create topic
            </Button>
          </div>
        </form>
      )}

      {/* Search + Category Filter */}
      {topics.length > 0 && (
        <div className="space-y-2.5">
          <Input
            type="search"
            placeholder="Search topics, items, resources, or notes"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["All", ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[44px] px-3 rounded-[var(--radius-sm)] text-xs font-medium border transition-colors ${
                    categoryFilter === cat
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                      : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
              <button
                type="button"
                onClick={() => setCollapsedTopics(new Set())}
                className="min-h-[44px] hover:text-[var(--ink)]"
              >
                Expand all
              </button>
              <button
                type="button"
                onClick={() =>
                  setCollapsedTopics(new Set(topics.map((t) => t.id)))
                }
                className="min-h-[44px] hover:text-[var(--ink)]"
              >
                Collapse all
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {topics.length === 0 ? (
        <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-4">
          <div className="space-y-1.5 measure">
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              Your roadmap starts blank
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Add your own topics and study resources, paste an outline with
              bulk import, or start from a light topic template.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              onClick={() => setShowNewTopic(true)}
            >
              Add first topic
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setBulkOpen(true)}
            >
              Bulk import outline
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={handleApplyTemplate}
            >
              Start from a template
            </Button>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {visibleTopics.map((topic) => {
            const q = searchQuery.trim().toLowerCase();
            const topicItems = items
              .filter((i) => i.topicId === topic.id)
              .filter(
                (i) =>
                  !q ||
                  topic.name.toLowerCase().includes(q) ||
                  i.title.toLowerCase().includes(q) ||
                  (i.notes ?? "").toLowerCase().includes(q) ||
                  (i.resourceName ?? "").toLowerCase().includes(q)
              );
            const doneCount = items.filter(
              (i) => i.topicId === topic.id && i.status === "done"
            ).length;
            const totalCount = items.filter(
              (i) => i.topicId === topic.id
            ).length;
            const isNested = topic.parentTopicId !== null;
            const isCollapsed = collapsedTopics.has(topic.id);

            return (
              <section
                key={topic.id}
                draggable
                onDragStart={() => setDragTopicId(topic.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropTopicOn(topic.id)}
                className={`space-y-1 ${
                  isNested
                    ? "ml-4 sm:ml-6 pl-3 border-l-2 border-[var(--primary)]"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2 py-2 border-b border-[var(--hairline)]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-4 h-4 text-[var(--ink-muted)] shrink-0 cursor-grab" />
                    <button
                      type="button"
                      onClick={() => toggleCollapse(topic.id)}
                      aria-label={isCollapsed ? "Expand topic" : "Collapse topic"}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {editingTopicId === topic.id ? (
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="text"
                          value={editTopicName}
                          onChange={(e) => setEditTopicName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRenameTopic(topic.id);
                          }}
                          className="min-h-[44px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => handleRenameTopic(topic.id)}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleCollapse(topic.id)}
                        className="min-w-0 text-left"
                      >
                        <h2 className="text-base font-semibold text-[var(--ink)] truncate">
                          {topic.name}
                        </h2>
                        <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                          {topic.category},{" "}
                          {totalCount === 0
                            ? "0 items"
                            : `${doneCount} of ${totalCount} done`}
                        </p>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={topic.isActive ? "primary" : "secondary"}
                      onClick={() => handleToggleActiveTopic(topic)}
                    >
                      {topic.isActive ? "Active" : "Set active"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => moveTopic(topic.id, -1)}
                      aria-label="Move topic up"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      <ArrowUp className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTopic(topic.id, 1)}
                      aria-label="Move topic down"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTopicId(topic.id);
                        setEditTopicName(topic.name);
                      }}
                      aria-label="Rename topic"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      <Edit3 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTopic(topic.id)}
                      aria-label="Delete topic"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--primary-text)]"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="pl-2 sm:pl-4">
                    {topicItems.map((item) =>
                      editingItemId === item.id ? (
                        <form
                          key={item.id}
                          onSubmit={(e) => handleSaveItemEdit(e, item.id)}
                          className="my-2 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-3 space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <Input
                              type="text"
                              required
                              value={editItemTitle}
                              onChange={(e) => setEditItemTitle(e.target.value)}
                              placeholder="Item title"
                            />
                            <Input
                              type="text"
                              value={editItemResource}
                              onChange={(e) =>
                                setEditItemResource(e.target.value)
                              }
                              placeholder="Resource name"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <Input
                              type="url"
                              value={editItemUrl}
                              onChange={(e) => setEditItemUrl(e.target.value)}
                              placeholder="Resource URL"
                            />
                            <Select
                              value={editItemType}
                              onChange={(e) =>
                                setEditItemType(
                                  e.target.value as RoadmapItemType
                                )
                              }
                            >
                              <option value="learn">Learn</option>
                              <option value="practice">Practice</option>
                              <option value="project">Project</option>
                              <option value="revise">Revise</option>
                            </Select>
                            <Input
                              type="number"
                              min={1}
                              max={240}
                              value={editItemMin}
                              onChange={(e) => setEditItemMin(e.target.value)}
                              placeholder="Minutes"
                            />
                          </div>
                          <Input
                            type="text"
                            value={editItemStoppedAt}
                            onChange={(e) =>
                              setEditItemStoppedAt(e.target.value)
                            }
                            placeholder="Stopped at (e.g. lecture 7, 14:20)"
                          />
                          <Textarea
                            rows={2}
                            value={editItemNotes}
                            onChange={(e) => setEditItemNotes(e.target.value)}
                            placeholder="Notes (timestamps, links, reminders)"
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingItemId(null)}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" size="sm" variant="primary">
                              Save
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <ListRow
                          key={item.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragItemId(item.id);
                            }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.stopPropagation();
                              dropItemOn(topic.id, item.id);
                            }}
                            className="flex items-start gap-2 min-w-0"
                          >
                            <GripVertical className="w-4 h-4 text-[var(--ink-muted)] mt-0.5 shrink-0 cursor-grab" />
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-medium ${
                                  item.status === "done"
                                    ? "text-[var(--ink-muted)] line-through"
                                    : "text-[var(--ink)]"
                                }`}
                              >
                                {item.title}
                              </div>
                              <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                                {item.type}
                                {item.estimatedMinutes
                                  ? `, ${item.estimatedMinutes} min`
                                  : ""}
                                {item.resourceName
                                  ? `, ${item.resourceName}`
                                  : ""}
                              </div>
                              {item.stoppedAt && (
                                <div className="text-xs text-[var(--ink)] mt-0.5">
                                  Stopped at: {item.stoppedAt}
                                </div>
                              )}
                              {item.notes && (
                                <div className="text-xs text-[var(--ink-muted)] mt-0.5 measure">
                                  {item.notes}
                                </div>
                              )}
                              {item.resourceUrl && (
                                <a
                                  href={item.resourceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-[var(--primary-text)] hover:underline mt-0.5"
                                >
                                  Open resource
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1 self-end sm:self-center shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant={
                                item.status === "in_progress"
                                  ? "attention"
                                  : "secondary"
                              }
                              onClick={() =>
                                handleSetStatus(
                                  item,
                                  item.status === "in_progress"
                                    ? "todo"
                                    : "in_progress"
                                )
                              }
                            >
                              {item.status === "in_progress"
                                ? "In progress"
                                : "Start"}
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant={
                                item.status === "done"
                                  ? "mastered"
                                  : "secondary"
                              }
                              onClick={() =>
                                handleSetStatus(
                                  item,
                                  item.status === "done" ? "todo" : "done"
                                )
                              }
                            >
                              Done
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => handleMoveItemLater(item)}
                            >
                              Move to later
                            </Button>

                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              aria-label="Edit item"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            >
                              <Edit3 className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(topic.id, item.id, -1)}
                              aria-label="Move item up"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            >
                              <ArrowUp className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(topic.id, item.id, 1)}
                              aria-label="Move item down"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            >
                              <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              aria-label="Delete item"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--primary-text)]"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                          </div>
                        </ListRow>
                      )
                    )}

                    {/* Add Item */}
                    {addingItemTopicId === topic.id ? (
                      <form
                        onSubmit={(e) => handleCreateItem(e, topic.id)}
                        className="my-2 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-3 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Input
                            type="text"
                            autoFocus
                            required
                            placeholder="Item title"
                            value={itemTitle}
                            onChange={(e) => setItemTitle(e.target.value)}
                          />
                          <Input
                            type="text"
                            placeholder="Resource name"
                            value={itemResource}
                            onChange={(e) => setItemResource(e.target.value)}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            type="url"
                            placeholder="Resource URL (optional)"
                            value={itemUrl}
                            onChange={(e) => setItemUrl(e.target.value)}
                          />
                          <Select
                            value={itemType}
                            onChange={(e) =>
                              setItemType(e.target.value as RoadmapItemType)
                            }
                          >
                            <option value="learn">Learn</option>
                            <option value="practice">Practice</option>
                            <option value="project">Project</option>
                            <option value="revise">Revise</option>
                          </Select>
                          <Input
                            type="number"
                            min={5}
                            max={240}
                            placeholder="Minutes"
                            value={itemEstMin}
                            onChange={(e) => setItemEstMin(e.target.value)}
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setAddingItemTopicId(null)}
                          >
                            Cancel
                          </Button>
                          <Button type="submit" size="sm" variant="primary">
                            Add item
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingItemTopicId(topic.id)}
                        className="min-h-[44px] text-xs font-medium text-[var(--primary-text)] hover:underline"
                      >
                        Add item
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Bulk Import Sheet */}
      <Sheet
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk import roadmap"
        subtitle="Paste an indented outline or CSV (topic,item,resource,type)."
      >
        <div className="space-y-4">
          <Textarea
            rows={7}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`Sliding Window [DSA]\n  - Fixed window pattern | NeetCode | learn | 20m\n  - Longest Substring Without Repeating | LeetCode | practice | 30m\n\nOr CSV:\ntopic,item,resource,type\nDBMS,ACID Properties,OSTEP,learn`}
          />

          {parsedPreview.length > 0 && (
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)] p-3.5 space-y-2 max-h-48 overflow-y-auto">
              <p className="text-xs font-medium text-[var(--ink)] tabular-nums">
                Preview: {parsedPreview.length} topics,{" "}
                {parsedPreview.reduce((acc, t) => acc + t.items.length, 0)}{" "}
                items
              </p>
              {parsedPreview.map((t, idx) => (
                <div key={idx} className="text-xs space-y-0.5">
                  <div className="font-semibold text-[var(--ink)]">
                    {t.name} ({t.category})
                  </div>
                  <ul className="pl-4 space-y-0.5 text-[var(--ink-muted)]">
                    {t.items.map((it, j) => (
                      <li key={j}>
                        {it.title} ({it.type}
                        {it.resourceName ? `, ${it.resourceName}` : ""})
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setBulkOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={importing || parsedPreview.length === 0}
              onClick={handleBulkImport}
            >
              {importing ? "Importing..." : "Import roadmap"}
            </Button>
          </div>
        </div>
      </Sheet>

      <DidItStickModal
        open={stickItem !== null}
        onClose={() => setStickItem(null)}
        item={stickItem}
      />
    </div>
  );
}
