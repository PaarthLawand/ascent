"use client";

import React from "react";

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--primary)] focus:outline-none ${className}`}
      {...props}
    />
  );
}

export function Textarea({
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--primary)] focus:outline-none ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--hairline)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--primary)] focus:outline-none ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
