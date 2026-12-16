"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "@/lib/theme";

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  Icon: typeof Sun;
}> = [
  {
    value: "light",
    label: "Light",
    description: "Bright crisp workspace surfaces",
    Icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Low-glare midnight navy palette",
    Icon: Moon,
  },
  {
    value: "system",
    label: "Automatic",
    description: "Matches your device settings",
    Icon: Monitor,
  },
];

export function ThemeSelector({
  variant = "compact",
}: {
  variant?: "compact" | "cards";
}) {
  const { preference, resolvedTheme, hydrated, setTheme } = useTheme();

  if (variant === "cards") {
    return (
      <div
        role="radiogroup"
        aria-label="Theme preference"
        className="grid gap-3 sm:grid-cols-3"
      >
        {THEME_OPTIONS.map(({ value, label, description, Icon }) => {
          const selected = hydrated && preference === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(value)}
              className={`group relative flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-150 ${
                selected
                  ? "border-blue-500/70 bg-blue-50/70 shadow-xs ring-1 ring-blue-500/30 dark:border-blue-400/60 dark:bg-blue-500/12 dark:ring-blue-400/25"
                  : "border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/60 hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)]"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                    selected
                      ? "cw-btn-gradient text-white"
                      : "bg-[var(--cw-surface)] text-[var(--cw-muted)] ring-1 ring-[var(--cw-border)] group-hover:text-[var(--cw-ink)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {selected ? (
                  <span className="rounded-full bg-blue-600/12 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-400/20 dark:text-blue-300">
                    Active
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm font-semibold text-[var(--cw-ink)]">
                {label}
              </p>
              <p className="mt-0.5 text-xs text-[var(--cw-muted)]">
                {value === "system" && hydrated
                  ? `Matches OS (${resolvedTheme === "dark" ? "Dark" : "Light"})`
                  : description}
              </p>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] p-1"
    >
      {THEME_OPTIONS.map(({ value, label, Icon }) => {
        const selected = hydrated && preference === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            onClick={() => setTheme(value)}
            className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-all duration-150 ${
              selected
                ? "cw-btn-gradient text-white shadow-xs"
                : "text-[var(--cw-muted)] hover:bg-[var(--cw-surface)]/70 hover:text-[var(--cw-ink)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
