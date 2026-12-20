"use client";

import React from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "mastered"
  | "attention"
  | "highlight";

interface ButtonProps extends React.ComponentPropsWithRef<"button"> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const height =
    size === "sm"
      ? "min-h-[44px] px-3 text-xs"
      : "min-h-[44px] px-4 text-sm";

  const styles: Record<ButtonVariant, string> = {
    primary:
      "bg-[var(--primary)] text-[var(--ink-on-accent)] hover:opacity-90 border border-transparent",
    secondary:
      "bg-[var(--surface)] text-[var(--ink)] border border-[var(--hairline)] hover:bg-[var(--surface-elevated)]",
    ghost:
      "bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] border border-transparent",
    mastered:
      "bg-[var(--mastered)] text-[var(--ink-on-accent)] hover:opacity-90 border border-transparent",
    attention:
      "bg-[var(--attention-soft)] text-[var(--ink)] border border-[var(--attention)] hover:bg-[var(--attention)]/30",
    highlight:
      "bg-[var(--highlight)] text-[var(--ink-on-accent)] hover:opacity-90 border border-transparent",
  };

  return (
    <button
      className={`inline-flex items-center justify-center font-medium rounded-[var(--radius-md)] transition-transform active:scale-[0.98] disabled:opacity-50 cursor-pointer ${height} ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
