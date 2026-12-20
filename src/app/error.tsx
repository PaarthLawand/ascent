"use client";

import { Button } from "@/components/ui/Button";

export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-4">
      <div className="space-y-1 measure">
        <h1 className="text-lg font-semibold text-[var(--ink)]">
          Something did not load
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Your saved data is safe. Try reloading this view.
        </p>
      </div>
      <Button type="button" variant="primary" onClick={() => reset()}>
        Try again
      </Button>
    </section>
  );
}
