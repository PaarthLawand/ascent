import React from "react";

export function ActiveDots30({
  activeDates,
  allDates,
}: {
  activeDates: Set<string>;
  allDates: string[];
}) {
  return (
    <div className="flex flex-col items-start sm:items-end gap-1.5">
      <div
        className="grid grid-cols-10 gap-1"
        role="img"
        aria-label={`${activeDates.size} active days in the last 30`}
      >
        {allDates.map((d) => {
          const active = activeDates.has(d);
          return (
            <span
              key={d}
              title={d}
              className={`w-2 h-2 rounded-full ${
                active
                  ? "bg-[var(--primary)]"
                  : "bg-[var(--raised-2)] border border-[var(--line)]"
              }`}
            />
          );
        })}
      </div>
      <span className="text-[12px] text-[var(--muted)] tabular-nums">
        {activeDates.size} active days in last 30
      </span>
    </div>
  );
}
