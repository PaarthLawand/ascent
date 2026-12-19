"use client";

import React from "react";

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (val: T) => void;
  ariaLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "Options",
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="grid gap-1 p-1 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--hairline)]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[44px] px-2.5 py-1.5 rounded-[calc(var(--radius-md)-2px)] text-left sm:text-center transition-colors ${
              active
                ? "bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold border border-transparent"
                : "text-[var(--ink-muted)] hover:text-[var(--ink)] border border-transparent"
            }`}
          >
            <div className="text-xs sm:text-sm leading-tight">{opt.label}</div>
            {opt.hint && (
              <div
                className={`text-[11px] font-normal mt-0.5 tabular-nums ${
                  active ? "text-[var(--ink-on-accent)]/80" : "text-[var(--ink-muted)]"
                }`}
              >
                {opt.hint}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
