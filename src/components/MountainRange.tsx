"use client";

import { useRouter } from "next/navigation";

export interface PeakTopic {
  id: number;
  name: string;
  masteryLevel: number;
  itemsDone: number;
  itemsTotal: number;
  topicPct: number;
}

export function MountainRange({
  topics,
  weakIds,
}: {
  topics: PeakTopic[];
  weakIds: Set<number>;
}) {
  const router = useRouter();

  if (topics.length === 0) return null;

  const baseLine = 132;
  const maxPeakHeight = 96;
  const minPeakHeight = 18;
  const slotWidth = Math.max(44, Math.min(72, 600 / Math.max(topics.length, 1)));
  const svgWidth = Math.max(360, topics.length * slotWidth + 24);

  return (
    <div className="space-y-2.5">
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${svgWidth} 162`}
          className="w-full min-w-[340px] h-40"
          role="img"
          aria-label="Readiness mountain range"
        >
          <line
            x1="0"
            y1={baseLine}
            x2={svgWidth}
            y2={baseLine}
            stroke="var(--hairline)"
            strokeWidth="1"
          />

          {topics.map((t, idx) => {
            const cx = 12 + idx * slotWidth + slotWidth / 2;
            const halfBase = slotWidth * 0.56;
            const height =
              minPeakHeight + (t.masteryLevel / 4) * (maxPeakHeight - minPeakHeight);
            const peakY = baseLine - height;

            const isSolid = t.masteryLevel >= 3;
            const isAttention = !isSolid && weakIds.has(t.id);
            const color = isSolid
              ? "var(--mastered)"
              : isAttention
              ? "var(--attention)"
              : "var(--primary)";

            const shortLabel =
              t.name.length > 9 ? `${t.name.slice(0, 8)}…` : t.name;

            return (
              <g
                key={t.id}
                role="link"
                tabIndex={0}
                aria-label={`${t.name}, level ${t.masteryLevel}`}
                onClick={() => router.push(`/readiness/${t.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/readiness/${t.id}`);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <polygon
                  points={`${cx - halfBase},${baseLine} ${cx},${peakY} ${cx + halfBase},${baseLine}`}
                  fill={color}
                  fillOpacity={0.22}
                  stroke={color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Invisible 44px+ hit target */}
                <rect
                  x={cx - Math.max(22, halfBase)}
                  y={0}
                  width={Math.max(44, halfBase * 2)}
                  height={160}
                  fill="transparent"
                />
                <text
                  x={cx}
                  y={149}
                  textAnchor="middle"
                  fill="var(--ink-muted)"
                  fontSize="10"
                  fontFamily="var(--font-body)"
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--mastered)]" />
          Solid (level 3 to 4)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
          In progress
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--attention)]" />
          Needs attention
        </span>
      </div>
    </div>
  );
}
