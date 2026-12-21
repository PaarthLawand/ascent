"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  computeConstellationLayout,
  suggestPrerequisites,
  type StarNode,
} from "@/lib/constellationLayout";
import { CATEGORIES, type Category } from "@/db/schema";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { ListRow } from "./ui/ListRow";
import { SegmentedControl } from "./ui/SegmentedControl";

interface RawTopicNode {
  id: number;
  name: string;
  category: Category;
  masteryLevel: number;
  isActive: boolean;
  itemsDone: number;
  itemsTotal: number;
  topicPct: number;
  untouched14Days: boolean;
  prerequisiteIds: number[];
}

export function ConstellationCanvas({
  topics,
}: {
  topics: RawTopicNode[];
}) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [view, setView] = useState<"map" | "list">("map");
  const [categoryFilter, setCategoryFilter] = useState<"All" | Category>("All");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  // Pan & zoom transform
  const [camera, setCamera] = useState({ x: 0, y: 0, scale: 1 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Compute deterministic layout once per topic list and persist positions in localStorage
  const nodes: StarNode[] = useMemo(() => {
    const computed = computeConstellationLayout(topics);
    if (typeof window === "undefined") return computed;
    try {
      const saved = JSON.parse(
        localStorage.getItem("ascent-constellation-pos") || "{}"
      ) as Record<string, { x: number; y: number }>;
      const merged = computed.map((n) =>
        saved[String(n.id)]
          ? { ...n, x: saved[String(n.id)].x, y: saved[String(n.id)].y }
          : n
      );
      const toSave: Record<string, { x: number; y: number }> = {};
      for (const n of merged) toSave[String(n.id)] = { x: n.x, y: n.y };
      localStorage.setItem("ascent-constellation-pos", JSON.stringify(toSave));
      return merged;
    } catch {
      return computed;
    }
  }, [topics]);

  // Combine explicit prerequisite links + suggested links by name
  const edges = useMemo(() => {
    const list: [number, number][] = [];
    const seen = new Set<string>();
    for (const n of nodes) {
      for (const pid of n.prerequisiteIds) {
        const key = `${pid}-${n.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push([pid, n.id]);
        }
      }
    }
    if (list.length === 0) {
      for (const pair of suggestPrerequisites(nodes)) {
        const key = `${pair[0]}-${pair[1]}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push(pair);
        }
      }
    }
    return list;
  }, [nodes]);

  const nodeMap = useMemo(
    () => new Map(nodes.map((n) => [n.id, n])),
    [nodes]
  );

  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;

  const q = search.trim().toLowerCase();

  // Draw Canvas 2D
  useEffect(() => {
    if (view !== "map") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(360, rect.height);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Read current theme CSS tokens
    const styles = getComputedStyle(document.documentElement);
    const bg = styles.getPropertyValue("--bg").trim() || "#0F0E1A";
    const text = styles.getPropertyValue("--text").trim() || "#F4EFE6";
    const muted = styles.getPropertyValue("--muted").trim() || "#A9A5C4";
    const primary = styles.getPropertyValue("--primary").trim() || "#FF6B1A";
    const highlight = styles.getPropertyValue("--highlight").trim() || "#FFC21A";
    const mastered = styles.getPropertyValue("--mastered").trim() || "#2FD3A0";
    const attention = styles.getPropertyValue("--attention").trim() || "#FFD43B";
    const dimStar = styles.getPropertyValue("--dim-star").trim() || "#5B5880";

    // Clear with deep sky background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle static background starfield (2 parallax layers)
    ctx.fillStyle = muted;
    for (let i = 0; i < 48; i++) {
      const sx =
        (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * w +
        camera.x * 0.08;
      const sy =
        (((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1) * h +
        camera.y * 0.08;
      ctx.globalAlpha = i % 3 === 0 ? 0.25 : 0.12;
      ctx.beginPath();
      ctx.arc(((sx % w) + w) % w, ((sy % h) + h) % h, i % 5 === 0 ? 1.3 : 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fit normalized 1000x640 into viewport
    const baseScale = Math.min(w / 1000, h / 640);
    const totalScale = baseScale * camera.scale;
    const offsetX = (w - 1000 * totalScale) / 2 + camera.x;
    const offsetY = (h - 640 * totalScale) / 2 + camera.y;

    const toScreen = (nx: number, ny: number) => ({
      sx: nx * totalScale + offsetX,
      sy: ny * totalScale + offsetY,
    });

    // Draw prerequisite edges
    for (const [fromId, toId] of edges) {
      const a = nodeMap.get(fromId);
      const b = nodeMap.get(toId);
      if (!a || !b) continue;
      const pa = toScreen(a.x, a.y);
      const pb = toScreen(b.x, b.y);
      const bothStarted = a.masteryLevel > 0 && b.masteryLevel > 0;
      ctx.strokeStyle = bothStarted ? primary : muted;
      ctx.globalAlpha = bothStarted ? 0.45 : 0.15;
      ctx.lineWidth = bothStarted ? 1.5 : 1;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      ctx.stroke();
    }

    // Today's route: dashed primary path through active topics
    const activeNodes = nodes.filter((n) => n.isActive);
    if (activeNodes.length >= 2) {
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      activeNodes.forEach((n, idx) => {
        const p = toScreen(n.x, n.y);
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;

    // Draw stars
    for (const n of nodes) {
      const filteredOut =
        (categoryFilter !== "All" && n.category !== categoryFilter) ||
        (q.length > 0 && !n.name.toLowerCase().includes(q));

      const p = toScreen(n.x, n.y);
      const radius = Math.max(5, Math.min(14, 5 + Math.log(1 + n.itemsTotal) * 3.5));

      ctx.globalAlpha = filteredOut ? 0.18 : 1;

      // Untouched 14+ days soft amber halo
      if (n.untouched14Days && n.masteryLevel > 0) {
        ctx.strokeStyle = attention;
        ctx.lineWidth = 2;
        ctx.globalAlpha = filteredOut ? 0.1 : 0.5;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = filteredOut ? 0.18 : 1;
      }

      // Level 3+ halo
      if (n.masteryLevel >= 3) {
        const grad = ctx.createRadialGradient(
          p.sx,
          p.sy,
          radius * 0.5,
          p.sx,
          p.sy,
          radius * 2.4
        );
        grad.addColorStop(0, "rgba(255, 107, 26, 0.32)");
        grad.addColorStop(1, "rgba(255, 107, 26, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Star core
      const coreColor =
        n.masteryLevel >= 3
          ? highlight
          : n.masteryLevel > 0 || n.itemsDone > 0
          ? primary
          : dimStar;

      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Level 4 flare ring
      if (n.masteryLevel >= 4) {
        ctx.strokeStyle = mastered;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active topic orbit ring
      if (n.isActive) {
        ctx.strokeStyle = primary;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius + 9, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Selected ring
      if (n.id === selectedId) {
        ctx.strokeStyle = text;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius + 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Labels: always for active/selected/hovered or higher zoom
      const showLabel =
        n.isActive ||
        n.id === selectedId ||
        n.id === hoveredId ||
        camera.scale >= 1.2 ||
        nodes.length <= 12;

      if (showLabel && !filteredOut) {
        ctx.fillStyle = text;
        ctx.font = "500 12px Instrument Sans, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(n.name, p.sx, p.sy + radius + 16);
      }
      ctx.globalAlpha = 1;
    }
  }, [view, nodes, edges, nodeMap, camera, categoryFilter, q, selectedId, hoveredId]);

  function hitTest(clientX: number, clientY: number): StarNode | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const w = rect.width;
    const h = rect.height;
    const baseScale = Math.min(w / 1000, h / 640);
    const totalScale = baseScale * camera.scale;
    const offsetX = (w - 1000 * totalScale) / 2 + camera.x;
    const offsetY = (h - 640 * totalScale) / 2 + camera.y;

    for (const n of nodes) {
      const sx = n.x * totalScale + offsetX;
      const sy = n.y * totalScale + offsetY;
      if (Math.hypot(x - sx, y - sy) <= 22) {
        return n;
      }
    }
    return null;
  }

  async function toggleActive(topic: StarNode) {
    await fetch(`/api/roadmap/topics/${topic.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !topic.isActive }),
    });
    router.refresh();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (nodes.length === 0) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const idx = nodes.findIndex((n) => n.id === selectedId);
      setSelectedId(nodes[(idx + 1) % nodes.length].id);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const idx = nodes.findIndex((n) => n.id === selectedId);
      setSelectedId(nodes[(idx - 1 + nodes.length) % nodes.length].id);
    } else if (e.key === "Enter" && selectedId) {
      router.push(`/readiness/${selectedId}`);
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="Constellation view"
          value={view}
          onChange={setView}
          options={[
            { value: "map", label: "Constellation" },
            { value: "list", label: "List" },
          ]}
        />

        <div className="flex items-center gap-2">
          <Input
            type="search"
            placeholder="Find topic"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:w-48"
          />
          {view === "map" && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setCamera({ x: 0, y: 0, scale: 1 })}
            >
              Fit all
            </Button>
          )}
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {(["All", ...CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`min-h-[44px] px-3 rounded-[var(--radius-sm)] text-[14px] border transition-colors ${
              categoryFilter === cat
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold"
                : "border-[var(--line)] bg-[var(--raised)] text-[var(--muted)]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {view === "map" ? (
        <div className="relative rounded-[var(--radius-lg)] border border-[var(--line)] overflow-hidden bg-[var(--bg)]">
          <canvas
            ref={canvasRef}
            tabIndex={0}
            aria-label="Constellation map of topics. Use arrow keys to select a star."
            onKeyDown={onKeyDown}
            onWheel={(e) => {
              e.preventDefault();
              const nextScale = Math.max(
                0.7,
                Math.min(2.6, camera.scale + (e.deltaY < 0 ? 0.14 : -0.14))
              );
              setCamera((c) => ({ ...c, scale: nextScale }));
            }}
            onPointerDown={(e) => {
              const hit = hitTest(e.clientX, e.clientY);
              if (hit) {
                setSelectedId(hit.id);
                setSheetExpanded(false);
                return;
              }
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: camera.x,
                origY: camera.y,
              };
            }}
            onPointerMove={(e) => {
              if (dragRef.current) {
                setCamera((c) => ({
                  ...c,
                  x: dragRef.current!.origX + (e.clientX - dragRef.current!.startX),
                  y: dragRef.current!.origY + (e.clientY - dragRef.current!.startY),
                }));
              } else {
                const hit = hitTest(e.clientX, e.clientY);
                setHoveredId(hit?.id ?? null);
              }
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerLeave={() => {
              dragRef.current = null;
              setHoveredId(null);
            }}
            onDoubleClick={(e) => {
              const hit = hitTest(e.clientX, e.clientY);
              if (hit) {
                setSelectedId(hit.id);
                setCamera((c) => ({ ...c, scale: Math.min(2.2, c.scale + 0.5) }));
              }
            }}
            className="w-full h-[460px] block cursor-grab active:cursor-grabbing touch-none"
          />

          {/* Selected Star Bottom Sheet / Detail Overlay */}
          {selectedNode && (
            <div
              className={`border-t border-[var(--line)] bg-[var(--raised)] p-4 transition-all ${
                sheetExpanded ? "min-h-[260px]" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <button
                    type="button"
                    onClick={() => setSheetExpanded((v) => !v)}
                    className="text-[12px] text-[var(--muted)] mb-1"
                  >
                    {selectedNode.category}
                  </button>
                  <h2 className="font-display text-[22px] font-semibold text-[var(--text)] leading-tight">
                    {selectedNode.name}
                  </h2>
                  <p className="text-[14px] text-[var(--muted)] tabular-nums mt-0.5">
                    Level {selectedNode.masteryLevel}, {selectedNode.itemsDone}{" "}
                    of {selectedNode.itemsTotal} items done ({selectedNode.topicPct}%)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="min-h-[44px] px-2 text-[14px] text-[var(--muted)]"
                >
                  Close
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <Link
                  href={`/readiness/${selectedNode.id}`}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-[14px] font-semibold"
                >
                  Open topic
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => toggleActive(selectedNode)}
                >
                  {selectedNode.isActive ? "Active" : "Set active"}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="border-t border-[var(--line)]">
          {nodes
            .filter(
              (n) =>
                (categoryFilter === "All" || n.category === categoryFilter) &&
                (!q || n.name.toLowerCase().includes(q))
            )
            .map((n) => (
              <ListRow key={n.id}>
                <Link
                  href={`/readiness/${n.id}`}
                  className="min-h-[44px] flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-[15px] font-medium text-[var(--text)]">
                      {n.name}
                    </div>
                    <div className="text-[12px] text-[var(--muted)] tabular-nums">
                      {n.category}, level {n.masteryLevel}, {n.itemsDone} of{" "}
                      {n.itemsTotal} items
                      {n.isActive ? ", active" : ""}
                    </div>
                  </div>
                  <span className="text-[14px] font-medium text-[var(--text)] tabular-nums">
                    {n.topicPct}%
                  </span>
                </Link>
              </ListRow>
            ))}
        </div>
      )}
    </div>
  );
}
