"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, Monitor, Moon, Sun, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SectionAnchorLink } from "@/components/marketing/SectionAnchorLink";
import { useTheme, type ThemePreference } from "@/lib/theme";

const NAV_LINKS = [
  { label: "Product", href: "/#features" },
  { label: "Solutions", href: "/#solutions" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Contact", href: "/#book-demo" },
];

const NEXT_THEME: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const THEME_LABEL: Record<ThemePreference, string> = {
  system: "Automatic theme",
  light: "Light theme",
  dark: "Dark theme",
};

export function MarketingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { preference, hydrated, setTheme } = useTheme();

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  function cycleTheme() {
    setTheme(NEXT_THEME[preference]);
  }

  const ThemeIcon =
    !hydrated || preference === "system"
      ? Monitor
      : preference === "dark"
        ? Moon
        : Sun;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--cw-border)]/80 bg-[var(--cw-surface)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="rounded-xl transition-opacity hover:opacity-90"
          aria-label="ClientWeb Home"
        >
          <BrandLogo />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <SectionAnchorLink
              key={item.href}
              href={item.href}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
            >
              {item.label}
            </SectionAnchorLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={
              hydrated ? `Theme: ${THEME_LABEL[preference]}. Click to switch.` : "Switch theme"
            }
            title={hydrated ? THEME_LABEL[preference] : "Switch theme"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)] transition-colors hover:border-[var(--cw-border-strong)] hover:text-[var(--cw-ink)]"
          >
            <ThemeIcon className="h-4 w-4" aria-hidden="true" />
          </button>

          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 text-sm font-medium text-[var(--cw-ink)] transition-colors hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)]"
          >
            Sign In
          </Link>

          <SectionAnchorLink
            href="/#book-demo"
            className="cw-btn-gradient inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
          >
            <span>Book a Demo</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </SectionAnchorLink>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Switch color theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)]"
          >
            <ThemeIcon className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-marketing-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink)]"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div
          id="mobile-marketing-menu"
          className="cw-popover-enter border-t border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 pb-5 pt-3 shadow-lg md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <SectionAnchorLink
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
              >
                {item.label}
              </SectionAnchorLink>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--cw-border)] pt-4">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-4 text-sm font-medium text-[var(--cw-ink)]"
            >
              Sign In
            </Link>
            <SectionAnchorLink
              href="/#book-demo"
              onClick={() => setMobileOpen(false)}
              className="cw-btn-gradient inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
            >
              <span>Book a Demo</span>
            </SectionAnchorLink>
          </div>
        </div>
      ) : null}
    </header>
  );
}
