"use client";

import React from "react";

interface RidgeProfileProps {
  altitudePct: number;
  nextWaypoint: string | null;
  calm?: boolean;
}

const RIDGE_POINTS: [number, number][] = [
  [0, 96],
  [55, 86],
  [105, 62],
  [155, 76],
  [215, 52],
  [275, 68],
  [340, 40],
  [410, 56],
  [485, 26],
  [545, 38],
  [600, 16],
];

function interpolateRidgeY(x: number): number {
  const clamped = Math.max(0, Math.min(600, x));
  for (let i = 0; i < RIDGE_POINTS.length - 1; i++) {
    const [x1, y1] = RIDGE_POINTS[i];
    const [x2, y2] = RIDGE_POINTS[i + 1];
    if (clamped >= x1 && clamped <= x2) {
      const t = (clamped - x1) / (x2 - x1 || 1);
      return y1 + (y2 - y1) * t;
    }
  }
  return RIDGE_POINTS[RIDGE_POINTS.length - 1][1];
}

export function RidgeProfile({
  altitudePct,
  nextWaypoint,
  calm = false,
}: RidgeProfileProps) {
  const clampedPct = Math.max(0, Math.min(100, altitudePct));
  const markerX = 36 + (clampedPct / 100) * 510;
  const markerY = interpolateRidgeY(markerX);

  const waypointX = Math.min(576, markerX + 72);
  const waypointY = interpolateRidgeY(waypointX);

  const polyline = RIDGE_POINTS.map(([x, y]) => `${x},${y}`).join(" ");
  const completedPoints = [
    ...RIDGE_POINTS.filter(([x]) => x < markerX),
    [markerX, markerY],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");

  const markerFill = calm ? "var(--highlight-calm)" : "var(--highlight)";

  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-4 mb-2">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-semibold text-[var(--ink)] tabular-nums">
            {clampedPct}%
          </span>
          <span className="text-sm text-[var(--ink-muted)]">
            readiness altitude
          </span>
        </div>
        {nextWaypoint && (
          <span className="text-xs sm:text-sm text-[var(--ink-muted)] truncate max-w-[220px]">
            Next waypoint: {nextWaypoint}
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 600 112"
        className="w-full h-24 overflow-visible"
        role="img"
        aria-label={`Readiness ridge profile at ${clampedPct} percent`}
      >
        <line
          x1="0"
          y1="102"
          x2="600"
          y2="102"
          stroke="var(--hairline)"
          strokeWidth="1"
        />

        <polyline
          fill="none"
          stroke="var(--hairline)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        <polyline
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={completedPoints}
          className="transition-all duration-300 ease-out"
        />

        {nextWaypoint && clampedPct < 96 && (
          <g className="transition-all duration-300 ease-out">
            <circle
              cx={waypointX}
              cy={waypointY}
              r="3.5"
              fill="var(--background)"
              stroke="var(--ink-muted)"
              strokeWidth="1.5"
            />
          </g>
        )}

        <g className="transition-all duration-300 ease-out">
          <circle
            cx={markerX}
            cy={markerY}
            r="6.5"
            fill={markerFill}
            stroke="var(--ink)"
            strokeWidth="1.75"
          />
          <text
            x={Math.min(510, Math.max(10, markerX))}
            y={Math.max(12, markerY - 12)}
            textAnchor={markerX > 460 ? "end" : "middle"}
            fill="var(--ink-muted)"
            fontSize="11"
            fontFamily="var(--font-body)"
          >
            You are here
          </text>
        </g>
      </svg>
    </div>
  );
}
