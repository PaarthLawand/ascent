"use client";

import React from "react";

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--raised)] border border-[var(--line)] px-3 py-2 text-[16px] sm:text-[15px] text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:outline-none ${className}`}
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
      className={`w-full rounded-[var(--radius-sm)] bg-[var(--raised)] border border-[var(--line)] px-3 py-2.5 text-[16px] sm:text-[15px] text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:outline-none ${className}`}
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
      className={`w-full min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--raised)] border border-[var(--line)] px-3 py-2 text-[16px] sm:text-[15px] text-[var(--text)] focus:border-[var(--primary)] focus:outline-none ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
