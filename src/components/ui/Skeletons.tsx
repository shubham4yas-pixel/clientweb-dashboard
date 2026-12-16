/**
 * Layout-preserving loading skeletons used inside Next.js Suspense boundaries
 * and route loading.tsx files.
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

      <div className="space-y-2 border-b border-slate-200/80 pb-5">
        <div className="h-7 w-48 animate-pulse rounded-lg bg-slate-200/80" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-slate-200/60" />
      </div>

      {cards > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200/80 bg-white p-5"
            >
              <div className="h-3.5 w-28 animate-pulse rounded bg-slate-200/70" />
              <div className="mt-3 h-7 w-20 animate-pulse rounded-md bg-slate-200/90" />
              <div className="mt-3 h-3 w-36 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200/80 bg-white p-5">
        <div className="h-5 w-40 animate-pulse rounded bg-slate-200/80" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 first:border-t-0 first:pt-0"
            >
              <div className="space-y-1.5">
                <div className="h-4 w-44 animate-pulse rounded bg-slate-200/80" />
                <div className="h-3 w-64 max-w-full animate-pulse rounded bg-slate-100" />
              </div>
              <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh bg-slate-50" aria-busy="true">
      <aside className="hidden w-64 shrink-0 bg-[#0B1528] p-5 lg:block">
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-800" />
        <div className="mt-8 space-y-2.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-9 w-full animate-pulse rounded-lg bg-slate-800/70"
            />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="h-5 w-44 animate-pulse rounded bg-slate-200/80" />
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-100" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-6">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}
