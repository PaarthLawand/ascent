"use client";

import React, { useEffect, useState } from "react";

export interface SkyMilestoneFlag {
  id: string;
  label: string;
  kind: "topic" | "mock" | "application";
}

interface LivingSkyProps {
  readinessPct: number;
  activeDaysLast30: number;
  loggedMinutesToday: number;
  greeting: string;
  nextWaypoint: string | null;
  milestones: SkyMilestoneFlag[];
  isComebackMode?: boolean;
  sunNudge?: boolean;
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

export function LivingSky({
  readinessPct,
  activeDaysLast30,
  loggedMinutesToday,
  greeting,
  nextWaypoint,
  milestones,
  isComebackMode = false,
  sunNudge = false,
}: LivingSkyProps) {
  const [scrollOffset, setScrollOffset] = useState(0);
  const [tiltX, setTiltX] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced) return;

    let rafId = 0;
    function onScroll() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        setScrollOffset(Math.min(40, window.scrollY * 0.12));
        rafId = 0;
      });
    }

    function onOrientation(e: DeviceOrientationEvent) {
      if (typeof e.gamma === "number") {
        // Clamp gentle horizontal tilt (-8..8px)
        const clamped = Math.max(-8, Math.min(8, e.gamma * 0.2));
        setTiltX(clamped);
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("deviceorientation", onOrientation, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("deviceorientation", onOrientation);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const clamped = Math.max(0, Math.min(100, readinessPct));
  const effectivePct = sunNudge ? Math.min(100, clamped + 4) : clamped;

  // Sun height: 0% sits just below the nearest ridge (y=128), 100% rises high (y=32)
  const sunY = 128 - (effectivePct / 100) * 96;
  const sunX = 110 + (effectivePct / 100) * 360;

  // Trail progress along nearest ridge
  const trailEndX = 24 + (effectivePct / 100) * 520;
  const trailEndY = interpolateTrailY(trailEndX);
  const climbedTrail = [
    ...TRAIL_POINTS.filter(([x]) => x < trailEndX),
    [trailEndX, trailEndY],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");

  const fullTrail = TRAIL_POINTS.map(([x, y]) => `${x},${y}`).join(" ");

  // Place up to 5 milestone flags along the climbed trail
  const visibleFlags = milestones.slice(0, 5);

  return (
    <section
      aria-label="Readiness sky"
      style={{ contain: "layout paint" }}
      className="rounded-[var(--radius-lg)] overflow-hidden border border-[var(--hairline)] bg-[var(--surface)]"
    >
      <div className="relative">
        <svg
          viewBox="0 0 600 176"
          className="w-full h-40 sm:h-44 block"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label={`Living sky showing ${clamped}% readiness`}
        >
          <defs>
            {/* Deliberate sky gradient exception */}
            <linearGradient id="sunrise-sky" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={
                  clamped < 20 ? "var(--sky-top-dawn)" : "var(--sky-top)"
                }
              />
              <stop
                offset="65%"
                stopColor={
                  clamped < 20 ? "var(--sky-mid-dawn)" : "var(--sky-mid)"
                }
              />
              <stop offset="100%" stopColor="var(--surface)" />
            </linearGradient>
          </defs>

          {/* Sky backdrop */}
          <rect width="600" height="176" fill="url(#sunrise-sky)" />

          {/* Sun */}
          <g
            style={{
              transform: `translate3d(${(tiltX * 0.4).toFixed(1)}px, ${(
                scrollOffset * 0.25
              ).toFixed(1)}px, 0)`,
              transition: "transform 250ms ease-out",
            }}
          >
            <circle
              cx={sunX}
              cy={sunY}
              r="22"
              fill={isComebackMode ? "var(--highlight-calm)" : "var(--highlight)"}
              className="transition-all duration-500 ease-out"
            />
            <circle
              cx={sunX}
              cy={sunY}
              r="15"
              fill="var(--primary)"
              fillOpacity={isComebackMode ? 0.45 : 0.85}
              className="transition-all duration-500 ease-out"
            />
          </g>

          {/* Far ridge (Layer 1) */}
          <g
            style={{
              transform: `translate3d(${(tiltX * 0.35).toFixed(1)}px, ${(
                scrollOffset * 0.2
              ).toFixed(1)}px, 0)`,
            }}
          >
            <path
              d="M0 176 L0 116 L95 82 L195 108 L310 66 L430 98 L530 74 L600 94 L600 176 Z"
              fill="var(--primary)"
              fillOpacity="0.16"
            />
          </g>

          {/* Mid ridge (Layer 2) */}
          <g
            style={{
              transform: `translate3d(${(tiltX * 0.65).toFixed(1)}px, ${(
                scrollOffset * 0.35
              ).toFixed(1)}px, 0)`,
            }}
          >
            <path
              d="M0 176 L0 132 L120 102 L240 124 L360 90 L485 118 L600 96 L600 176 Z"
              fill="var(--primary)"
              fillOpacity="0.28"
            />
          </g>

          {/* Near ridge (Layer 3) */}
          <g
            style={{
              transform: `translate3d(${tiltX.toFixed(1)}px, ${(
                scrollOffset * 0.5
              ).toFixed(1)}px, 0)`,
            }}
          >
            <path
              d="M0 176 L0 152 L140 134 L270 120 L420 102 L560 84 L600 92 L600 176 Z"
              fill="var(--surface)"
            />

            {/* Full planned trail */}
            <polyline
              fill="none"
              stroke="var(--hairline)"
              strokeWidth="1.75"
              strokeDasharray="4 4"
              points={fullTrail}
            />

            {/* Climbed trail */}
            <polyline
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={climbedTrail}
              className="transition-all duration-500 ease-out"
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

            {/* Climber marker */}
            <circle
              cx={trailEndX}
              cy={trailEndY}
              r="4.5"
              fill={isComebackMode ? "var(--highlight-calm)" : "var(--highlight)"}
              stroke="var(--ink)"
              strokeWidth="1.5"
              className="transition-all duration-500 ease-out"
            />
          </g>

          {/* Soft dawn haze in Comeback Mode */}
          {isComebackMode && (
            <rect
              width="600"
              height="176"
              fill="var(--surface)"
              fillOpacity="0.45"
            />
          )}
        </svg>
      </div>

      {/* Header Readout */}
      <div className="px-5 pb-5 pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-5xl sm:text-6xl font-semibold tabular-nums leading-none readiness-numeral">
            {clamped}%
          </span>
          <div>
            <p className="text-sm font-medium text-[var(--ink)]">
              {isComebackMode
                ? "Welcome back. Here is a 15-minute restart."
                : greeting}
            </p>
            <p className="text-xs text-[var(--ink-muted)] tabular-nums">
              {activeDaysLast30} active days in the last 30
              {loggedMinutesToday > 0
                ? `, ${loggedMinutesToday} min logged today`
                : ""}
            </p>
          </div>
        </div>

        {nextWaypoint && !isComebackMode && (
          <p className="text-xs text-[var(--ink-muted)] truncate max-w-[220px]">
            Next: {nextWaypoint}
          </p>
        )}
      </div>
    </section>
  );
}
