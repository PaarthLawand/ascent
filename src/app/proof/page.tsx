import Link from "next/link";
import { getProofWallData } from "@/lib/stats";
import { ListRow } from "@/components/ui/ListRow";

export const dynamic = "force-dynamic";

export default function ProofWallPage() {
  const { totals, timeline } = getProofWallData();

  const stats = [
    { value: totals.activeDaysLast30, label: "Active days (30d)" },
    { value: totals.problemsSolved, label: "Problems solved" },
    { value: totals.topicsSolid, label: "Topics solid" },
    { value: totals.cardsMastered, label: "Cards mastered" },
    { value: totals.gapsClosed, label: "Gaps closed" },
  ];

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--ink)]">
            Proof wall
          </h1>
          <p className="text-sm text-[var(--ink-muted)] measure">
            Evidence of steady work.
          </p>
        </div>
        <Link
          href="/logs"
          className="min-h-[44px] inline-flex items-center text-sm text-[var(--primary-text)] hover:underline shrink-0"
        >
          Log history
        </Link>
      </header>

      {/* Large Tabular Totals */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-y-6 gap-x-8 py-4 border-t border-b border-[var(--hairline)]">
        {stats.map((s) => (
          <div key={s.label}>
            <div className="font-display text-4xl font-semibold text-[var(--ink)] tabular-nums leading-none">
              {s.value}
            </div>
            <div className="text-xs text-[var(--ink-muted)] mt-1.5">
              {s.label}
            </div>
          </div>
        ))}
      </section>

      {/* Timeline */}
      <section>
        <h2 className="text-base font-semibold text-[var(--ink)] mb-1">
          Recent wins
        </h2>

        {timeline.length === 0 ? (
          <div className="py-6 border-t border-[var(--hairline)] space-y-3 measure">
            <p className="text-sm text-[var(--ink-muted)]">
              Your first win is one 15-minute floor session away.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--ink-on-accent)] text-sm font-semibold"
            >
              Go to today
            </Link>
          </div>
        ) : (
          <div className="border-t border-[var(--hairline)]">
            {timeline.map((win) => (
              <ListRow
                key={win.id}
                className="flex items-baseline justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {win.title}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {win.detail}
                  </p>
                </div>
                <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                  {win.date}
                </span>
              </ListRow>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
