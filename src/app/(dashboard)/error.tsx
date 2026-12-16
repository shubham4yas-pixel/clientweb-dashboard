"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      "[dashboard] Route error boundary caught an unexpected error.",
      error.digest ? `digest=${error.digest}` : "",
    );
  }, [error.digest]);

  return (
    <div className="cw-card cw-page-enter mx-auto mt-10 max-w-lg border-rose-200/80 p-8 text-center dark:border-rose-500/30">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-[var(--cw-ink)]">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-[var(--cw-muted)]">
        An unexpected error occurred while rendering this workspace view. Please
        try again or return to Overview.
      </p>
      {error.digest ? (
        <p className="mt-2 font-mono text-xs text-[var(--cw-muted)]">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Try again</span>
        </button>
        <Link
          href="/overview"
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
        >
          Go to Overview
        </Link>
      </div>
    </div>
  );
}
