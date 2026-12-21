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
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const height =
    size === "lg"
      ? "min-h-[48px] px-5 text-[15px]"
      : size === "sm"
      ? "min-h-[44px] px-3 text-[14px]"
      : "min-h-[44px] px-4 text-[15px]";

  const styles: Record<ButtonVariant, string> = {
    primary:
      "bg-[var(--primary)] text-[var(--ink-on-accent)] font-semibold border border-transparent hover:brightness-105",
    secondary:
      "bg-[var(--raised)] text-[var(--text)] border border-[var(--line)] hover:bg-[var(--raised-2)]",
    ghost:
      "bg-transparent text-[var(--muted)] border border-transparent hover:text-[var(--text)] hover:bg-[var(--raised-2)]",
    mastered:
      "bg-[var(--mastered)] text-[var(--ink-on-accent)] font-semibold border border-transparent hover:brightness-105",
    attention:
      "bg-[var(--attention-soft)] text-[var(--text)] border border-[var(--attention)] hover:bg-[var(--attention)]/25",
    highlight:
      "bg-[var(--highlight)] text-[var(--ink-on-accent)] font-semibold border border-transparent hover:brightness-105",
  };

  return (
    <button
      className={`inline-flex items-center justify-center font-medium rounded-[var(--radius-sm)] transition-transform duration-100 active:scale-[0.98] disabled:opacity-45 cursor-pointer ${height} ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
