"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.href = "/";
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Unable to sign in. Please try again.");
    } catch {
      setError("Network issue. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[65vh] flex items-center justify-center px-2">
      <section className="w-full max-w-sm rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--hairline)] p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold text-[var(--ink)]">
            Ascent
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Enter your password to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Password
            </span>
            <Input
              type="password"
              autoFocus
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
            />
          </label>

          {error && (
            <p className="text-xs text-[var(--ink)] bg-[var(--attention-soft)] border border-[var(--attention)] rounded-[var(--radius-sm)] px-3 py-2">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </section>
    </div>
  );
}
