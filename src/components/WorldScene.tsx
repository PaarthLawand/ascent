"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { todayStr } from "@/lib/date";

export interface WorldFlag {
  id: string;
  kind: "topic" | "mock" | "application";
}

interface WorldSceneProps {
  readinessPct: number;
  milestones: WorldFlag[];
}

const TRAIL_POINTS: [number, number][] = [
  [24, 152],
  [90, 144],
  [156, 134],
  [222, 128],
  [288, 118],
  [354, 112],
  [420, 102],
  [486, 94],
  [560, 84],
];

function interpolateTrailY(x: number): number {
  const clamped = Math.max(TRAIL_POINTS[0][0], Math.min(560, x));
  for (let i = 0; i < TRAIL_POINTS.length - 1; i++) {
    const [x1, y1] = TRAIL_POINTS[i];
    const [x2, y2] = TRAIL_POINTS[i + 1];
    if (clamped >= x1 && clamped <= x2) {
      const t = (clamped - x1) / (x2 - x1 || 1);
      return y1 + (y2 - y1) * t;
    }
  }
  return TRAIL_POINTS[TRAIL_POINTS.length - 1][1];
}

function getCameraForRoute(
  pathname: string,
  calm: boolean
): {
  transform: string;
  scrimOpacity: number;
} {
  if (calm) {
    return {
      transform: "translate3d(0px, 0px, 0) scale(1)",
      scrimOpacity: pathname === "/" ? 0.72 : 0.9,
    };
  }
  if (pathname === "/") {
    return {
      transform: "translate3d(0px, 0px, 0) scale(1)",
      scrimOpacity: 0.72,
    };
  }
  if (pathname.startsWith("/readiness")) {
    return {
      transform: "translate3d(-3%, 4px, 0) scale(1.08)",
      scrimOpacity: 0.84,
    };
  }
  if (pathname.startsWith("/roadmap")) {
    return {
      transform: "translate3d(2%, -8px, 0) scale(1.03)",
      scrimOpacity: 0.9,
    };
  }
  return {
    transform: "translate3d(0px, -12px, 0) scale(1.02)",
    scrimOpacity: 0.92,
  };
}

function getSkyPhaseByClock(): "dawn" | "day" | "dusk" {
  const h = new Date().getHours();
  if (h >= 4 && h < 7) return "dawn";
  if (h >= 7 && h < 18) return "day";
  return "dusk";
}

export function WorldScene({ readinessPct, milestones }: WorldSceneProps) {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const [calm, setCalm] = useState(false);
  const [revealing, setRevealing] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const storedCalm = localStorage.getItem("ascent-calm-mode");
    const isCalm = storedCalm === "true" || (storedCalm === null && prefersReduced);
    setCalm(isCalm);
    if (isCalm) {
      document.documentElement.setAttribute("data-calm", "true");
    } else {
      document.documentElement.removeAttribute("data-calm");
    }

    const applyClockPhase = () => {
      if (document.hidden) return;
      document.documentElement.setAttribute(
        "data-sky-phase",
        getSkyPhaseByClock()
      );
    };
    applyClockPhase();
    const timer = window.setInterval(applyClockPhase, 10 * 60 * 1000);

    // Once-per-day open reveal (~1s, skippable by tap, never in calm mode)
    if (!isCalm && pathname === "/") {
      const today = todayStr();
      if (localStorage.getItem("ascent-reveal-date") !== today) {
        localStorage.setItem("ascent-reveal-date", today);
        setRevealing(true);
        const end = window.setTimeout(() => setRevealing(false), 1100);
        const skip = () => setRevealing(false);
        window.addEventListener("pointerdown", skip, { once: true });
        return () => {
          window.clearInterval(timer);
          window.clearTimeout(end);
          window.removeEventListener("pointerdown", skip);
        };
      }
    }

    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pathname]);

  const clamped = Math.max(0, Math.min(100, readinessPct));
  const sunY = 128 - (clamped / 100) * 94;
  const sunX = 110 + (clamped / 100) * 360;

  const trailEndX = 24 + (clamped / 100) * 520;
  const trailEndY = interpolateTrailY(trailEndX);
  const climbedTrail = [
    ...TRAIL_POINTS.filter(([x]) => x < trailEndX),
    [trailEndX, trailEndY],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");
  const fullTrail = TRAIL_POINTS.map(([x, y]) => `${x},${y}`).join(" ");

  const camera = getCameraForRoute(pathname, calm);
  const visibleFlags = milestones.slice(0, 5);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 h-[320px] pointer-events-none z-0 overflow-hidden"
      style={{ contain: "layout paint" }}
    >
      <div
        className="w-full h-full"
        style={{
          transform: camera.transform,
          transition:
            hidden || calm
              ? "none"
              : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: hidden || calm ? "auto" : "transform",
        }}
      >
        <svg
          viewBox="0 0 600 176"
          className="w-full h-full block"
          preserveAspectRatio="xMidYMin slice"
        >
          <defs>
            <linearGradient id="world-sky" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={
                  clamped < 20 ? "var(--sky-top-dawn)" : "var(--sky-top)"
                }
              />
              <stop
                offset="68%"
                stopColor={
                  clamped < 20 ? "var(--sky-mid-dawn)" : "var(--sky-mid)"
                }
              />
              <stop offset="100%" stopColor="var(--background)" />
            </linearGradient>
          </defs>

          <rect width="600" height="176" fill="url(#world-sky)" />

          {/* Sun */}
          <g>
            <circle
              cx={sunX}
              cy={sunY}
              r="24"
              fill="var(--highlight)"
              fillOpacity="0.9"
            />
            <circle
              cx={sunX}
              cy={sunY}
              r="15"
              fill="var(--primary)"
              fillOpacity="0.82"
            />
          </g>

          {/* Far ridge */}
          <path
            d="M0 176 L0 116 L95 82 L195 108 L310 66 L430 98 L530 74 L600 94 L600 176 Z"
            fill="var(--primary)"
            fillOpacity="0.14"
          />

          {/* Mid ridge */}
          <path
            d="M0 176 L0 132 L120 102 L240 124 L360 90 L485 118 L600 96 L600 176 Z"
            fill="var(--primary)"
            fillOpacity="0.24"
          />

          {/* Near ridge */}
          <path
            d="M0 176 L0 152 L140 134 L270 120 L420 102 L560 84 L600 92 L600 176 Z"
            fill="var(--surface)"
          />

          {/* Planned & climbed trail */}
          <polyline
            fill="none"
            stroke="var(--hairline)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            points={fullTrail}
          />
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={climbedTrail}
            className={revealing ? "ridge-reveal" : undefined}
          />

          {/* Milestone flags */}
          {visibleFlags.map((flag, idx) => {
            const frac = (idx + 1) / (visibleFlags.length + 1);
            const fx = 24 + frac * Math.max(40, trailEndX - 24);
            const fy = interpolateTrailY(fx);
            return (
              <g key={flag.id}>
                <line
                  x1={fx}
                  y1={fy}
                  x2={fx}
                  y2={fy - 14}
                  stroke="var(--ink)"
                  strokeWidth="1.25"
                />
                <polygon
                  points={`${fx},${fy - 14} ${fx + 9},${fy - 11} ${fx},${fy - 8}`}
                  fill={
                    flag.kind === "topic"
                      ? "var(--mastered)"
                      : "var(--highlight)"
                  }
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            "linear-gradient(to bottom, transparent 0%, transparent 32%, var(--background) 100%)",
          opacity: camera.scrimOpacity,
        }}
      />
    </div>
  );
}
