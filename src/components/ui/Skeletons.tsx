/**
 * Theme-aware layout-preserving loading skeletons used inside Next.js Suspense
 * boundaries and route loading.tsx files.
 */

export function PageSkeleton({
  cards = 4,
  rows = 5,
}: {
  cards?: number;
  rows?: number;
}) {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading dashboard content</span>

      <div className="space-y-2 border-b border-[var(--cw-border)] pb-5">
        <div className="h-7 w-48 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800/80" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-slate-200/60 dark:bg-slate-800/60" />
      </div>

      {cards > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }).map((_, index) => (
            <div key={index} className="cw-card p-5">
              <div className="h-3.5 w-28 animate-pulse rounded bg-slate-200/70 dark:bg-slate-800/70" />
              <div className="mt-3 h-7 w-20 animate-pulse rounded-md bg-slate-200/90 dark:bg-slate-800/90" />
              <div className="mt-3 h-3 w-36 animate-pulse rounded bg-slate-100 dark:bg-slate-800/50" />
            </div>
          ))}
        </div>
      ) : null}

      <div className="cw-card p-5">
        <div className="h-5 w-40 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800/80" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 border-t border-[var(--cw-border)] pt-3 first:border-t-0 first:pt-0"
            >
              <div className="space-y-1.5">
                <div className="h-4 w-44 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800/80" />
                <div className="h-3 w-64 max-w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/50" />
              </div>
              <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800/60" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div
      className="flex min-h-dvh bg-[var(--cw-canvas)]"
      aria-busy="true"
    >
      <aside
        style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
        className="hidden w-64 shrink-0 border-r border-white/10 p-5 lg:block"
      >
        <div className="h-9 w-36 animate-pulse rounded-lg bg-white/10" />
        <div className="mt-8 space-y-2.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-9 w-full animate-pulse rounded-xl bg-white/8"
            />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[var(--cw-border)] bg-[var(--cw-surface)] px-6">
          <div className="h-5 w-44 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800/80" />
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-9 w-32 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-6">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}
