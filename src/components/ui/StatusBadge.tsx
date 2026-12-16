import { AlertCircle, CheckCircle2, Clock, Info } from "lucide-react";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_STYLES: Record<
  BadgeTone,
  { wrapper: string; dot: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    wrapper: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-600",
    Icon: CheckCircle2,
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-600",
    Icon: Clock,
  },
  danger: {
    wrapper: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-600",
    Icon: AlertCircle,
  },
  info: {
    wrapper: "border-blue-200 bg-blue-50 text-blue-800",
    dot: "bg-blue-600",
    Icon: Info,
  },
  neutral: {
    wrapper: "border-slate-200 bg-slate-100 text-slate-700",
    dot: "bg-slate-500",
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
 * Accessible status pill pairing color with an icon or dot indicator and text.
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
