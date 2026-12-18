"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface SectionTabItem {
  id: string;
  label: string;
  badge?: string | number;
  icon?: LucideIcon;
  content: ReactNode;
}

interface SectionTabsProps {
  ariaLabel: string;
  tabs: SectionTabItem[];
  defaultTabId?: string;
}

/**
 * Accessible single-row tabbed section switcher following WAI-ARIA tablist
 * conventions, non-color border indicators, and responsive horizontal scroll.
 */
export function SectionTabs({
  ariaLabel,
  tabs,
  defaultTabId,
}: SectionTabsProps) {
  const [activeId, setActiveId] = useState<string>(
    defaultTabId && tabs.some((t) => t.id === defaultTabId)
      ? defaultTabId
      : (tabs[0]?.id ?? ""),
  );
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function focusTabAt(index: number) {
    const target = tabs[index];
    if (!target) return;
    setActiveId(target.id);
    const btn = tabRefs.current[index];
    if (btn) {
      btn.focus();
      btn.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusTabAt((idx + 1) % tabs.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusTabAt((idx - 1 + tabs.length) % tabs.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusTabAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusTabAt(tabs.length - 1);
    }
  }

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="scroll-thin flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-[var(--cw-border)] pb-px"
      >
        {tabs.map((tab, idx) => {
          const selected = tab.id === activeId;
          const Icon = tab.icon;
          const tabButtonId = `cw-tab-${tab.id}`;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={tabButtonId}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => {
                setActiveId(tab.id);
                tabRefs.current[idx]?.scrollIntoView({
                  block: "nearest",
                  inline: "nearest",
                });
              }}
              onKeyDown={(event) => handleKeyDown(event, idx)}
              className={`relative inline-flex min-h-10 shrink-0 items-center gap-2 rounded-t-xl px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                selected
                  ? "text-[var(--cw-accent)] after:absolute after:inset-x-2 after:bottom-0 after:border-b-[3px] after:border-[var(--cw-accent)] after:content-['']"
                  : "text-[var(--cw-muted)] hover:bg-[var(--cw-surface-subtle)]/70 hover:text-[var(--cw-ink)]"
              }`}
            >
              {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
              <span>{tab.label}</span>
              {tab.badge !== undefined ? (
                <span className="rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cw-ink-secondary)] tabular-nums">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        const tabButtonId = `cw-tab-${tab.id}`;
        return (
          <div
            key={tab.id}
            role="tabpanel"
            aria-labelledby={tabButtonId}
            hidden={!selected}
          >
            {selected ? tab.content : null}
          </div>
        );
      })}
    </div>
  );
}
