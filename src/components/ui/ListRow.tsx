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
      className={`py-3.5 border-b border-[var(--hairline)] last:border-b-0 ${className}`}
    >
      {children}
    </div>
  );
}
