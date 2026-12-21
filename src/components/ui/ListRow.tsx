import React from "react";

export function ListRow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`min-h-[56px] py-3 border-b border-[var(--line)] last:border-b-0 ${className}`}
    >
      {children}
    </div>
  );
}
