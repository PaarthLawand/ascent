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
  const minPeakHeight = 20;
  const slotWidth = Math.max(58, Math.min(86, 640 / Math.max(topics.length, 1)));
  const svgWidth = Math.max(360, topics.length * slotWidth + 24);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${svgWidth} 166`}
          className="w-full min-w-[340px] h-44"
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
              minPeakHeight +
              (t.masteryLevel / 4) * (maxPeakHeight - minPeakHeight);
            const peakY = baseLine - height;

            const isSolid = t.masteryLevel >= 3;
            const isLevel4 = t.masteryLevel >= 4;
            const isUntouched = t.masteryLevel === 0;
            const isThinFog = t.masteryLevel === 1 || t.masteryLevel === 2;
            const isAttention = !isSolid && weakIds.has(t.id);

            const color = isSolid
              ? "var(--mastered)"
              : isAttention
              ? "var(--attention)"
              : "var(--primary)";

            const shortLabel =
              t.name.length > 10 ? `${t.name.slice(0, 9)}…` : t.name;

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
                {/* Peak silhouette */}
                <polygon
                  points={`${cx - halfBase},${baseLine} ${cx},${peakY} ${cx + halfBase},${baseLine}`}
                  fill={color}
                  fillOpacity={isUntouched ? 0.12 : isSolid ? 0.28 : 0.2}
                  stroke={color}
                  strokeWidth={isLevel4 ? "2.25" : "1.75"}
                  strokeLinejoin="round"
                />

                {/* Level 4 peak catches the warm Sunrise rim light */}
                {isLevel4 && (
                  <polyline
                    points={`${cx - halfBase * 0.42},${peakY + height * 0.42} ${cx},${peakY} ${cx + halfBase * 0.28},${peakY + height * 0.28}`}
                    fill="none"
                    stroke="var(--highlight)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Soft fog bands over untouched (level 0) peaks */}
                {isUntouched && (
                  <g pointerEvents="none">
                    <rect
                      x={cx - halfBase * 0.85}
                      y={peakY + height * 0.18}
                      width={halfBase * 1.7}
                      height={10}
                      rx={5}
                      fill="var(--background)"
                      fillOpacity="0.78"
                    />
                    <rect
                      x={cx - halfBase * 0.95}
                      y={peakY + height * 0.55}
                      width={halfBase * 1.9}
                      height={9}
                      rx={4.5}
                      fill="var(--surface)"
                      fillOpacity="0.82"
                    />
                  </g>
                )}

                {/* Thinning fog band for started peaks (level 1-2) */}
                {isThinFog && (
                  <rect
                    pointerEvents="none"
                    x={cx - halfBase * 0.72}
                    y={peakY + height * 0.46}
                    width={halfBase * 1.44}
                    height={6}
                    rx={3}
                    fill="var(--background)"
                    fillOpacity={t.masteryLevel === 1 ? 0.52 : 0.28}
                  />
                )}

                {/* Invisible 44px+ hit target */}
                <rect
                  x={cx - Math.max(22, halfBase)}
                  y={0}
                  width={Math.max(44, halfBase * 2)}
                  height={164}
                  fill="transparent"
                />

                <text
                  x={cx}
                  y={152}
                  textAnchor="middle"
                  fill="var(--ink)"
                  fontSize="11"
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
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--mastered)]" />
          Solid (level 3 to 4)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--highlight)]" />
          Level 4 lit peak
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
          In progress (thin fog)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--attention)]" />
          Needs attention
        </span>
      </div>
    </div>
  );
}
