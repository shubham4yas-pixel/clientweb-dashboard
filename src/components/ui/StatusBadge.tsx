import { AlertCircle, CheckCircle2, Clock, Info } from "lucide-react";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_STYLES: Record<
  BadgeTone,
  { wrapper: string; dot: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    wrapper:
      "border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300",
    dot: "bg-emerald-600 dark:bg-emerald-400",
    Icon: CheckCircle2,
  },
  warning: {
    wrapper:
      "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300",
    dot: "bg-amber-600 dark:bg-amber-400",
    Icon: Clock,
  },
  danger: {
    wrapper:
      "border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300",
    dot: "bg-rose-600 dark:bg-rose-400",
    Icon: AlertCircle,
  },
  info: {
    wrapper:
      "border-blue-200/90 bg-blue-50 text-blue-800 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300",
    dot: "bg-blue-600 dark:bg-blue-400",
    Icon: Info,
  },
  neutral: {
    wrapper:
      "border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)]",
    dot: "bg-[var(--cw-muted)]",
    Icon: Info,
  },
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  withIcon?: boolean;
  className?: string;
}

/**
 * Accessible theme-aware status pill pairing color with an icon or indicator dot.
 */
export function StatusBadge({
  label,
  tone = "neutral",
  withIcon = true,
  className = "",
}: StatusBadgeProps) {
  const { wrapper, dot, Icon } = TONE_STYLES[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${wrapper} ${className}`}
    >
      {withIcon ? (
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
          aria-hidden="true"
        />
      )}
      <span>{label}</span>
    </span>
  );
}
