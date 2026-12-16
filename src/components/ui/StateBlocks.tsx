import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
  badge?: ReactNode;
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-[var(--cw-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1
            id="page-heading"
            tabIndex={-1}
            className="text-2xl font-semibold tracking-[-0.02em] text-[var(--cw-ink)]"
          >
            {title}
          </h1>
          {badge}
        </div>
        <p className="mt-1 max-w-3xl text-sm text-[var(--cw-muted)]">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "px-4 py-8" : "px-6 py-14"
      }`}
    >
      <div
        style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 dark:text-blue-400"
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3.5 text-sm font-semibold text-[var(--cw-ink)]">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-sm text-[var(--cw-muted)]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

interface ErrorBannerProps {
  title?: string;
  message: string;
  action?: ReactNode;
}

export function ErrorBanner({
  title = "Unable to load data",
  message,
  action,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-rose-950 sm:flex-row sm:items-start sm:justify-between dark:border-rose-500/30 dark:bg-rose-950/35 dark:text-rose-100"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-400"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-semibold text-rose-950 dark:text-rose-100">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-rose-800 dark:text-rose-200/90">
            {message}
          </p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
