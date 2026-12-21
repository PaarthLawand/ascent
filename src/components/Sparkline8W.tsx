import React from "react";

export function Sparkline8W({ values }: { values: number[] }) {
  const safe = values.length > 0 ? values : [0, 0, 0, 0, 0, 0, 0, 0];
  const max = Math.max(1, ...safe);
  const w = 128;
  const h = 32;
  const stepX = safe.length > 1 ? w / (safe.length - 1) : w;

  const points = safe
    .map((v, i) => {
      const x = (i * stepX).toFixed(1);
      const y = (h - 4 - (v / max) * (h - 8)).toFixed(1);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="overflow-visible"
      role="img"
      aria-label="8-week activity trend"
    >
      <polyline
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}
