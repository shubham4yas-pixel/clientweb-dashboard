"use client";

import { startTransition, useEffect, useState } from "react";
import {
  formatDateOnly,
  formatDateTime,
  formatDayLabel,
  formatRelativeTime,
} from "@/lib/formatters";

/**
 * Renders a deterministic date string during SSR/prerender and updates to
 * relative time ("5 minutes ago") after mount to comply with Next.js 16
 * Cache Components and avoid hydration mismatches.
 */
export function RelativeTime({
  iso,
  className = "",
}: {
  iso: string | null | undefined;
  className?: string;
}) {
  const [label, setLabel] = useState<string>(() => formatDateOnly(iso));

  useEffect(() => {
    const update = () => {
      startTransition(() => {
        setLabel(formatRelativeTime(iso));
      });
    };

    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [iso]);

  return (
    <time
      dateTime={iso ?? undefined}
      title={formatDateTime(iso)}
      className={className}
    >
      {label}
    </time>
  );
}

/**
 * Renders a deterministic date divider during SSR/prerender and updates to
 * browser-local "Today" / "Yesterday" labels after mount.
 */
export function DayDividerLabel({
  iso,
}: {
  iso: string | null | undefined;
}) {
  const [label, setLabel] = useState<string>(() => formatDateOnly(iso));

  useEffect(() => {
    startTransition(() => {
      setLabel(formatDayLabel(iso));
    });
  }, [iso]);

  return <>{label}</>;
}
