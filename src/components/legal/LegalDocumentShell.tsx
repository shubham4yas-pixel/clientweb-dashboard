import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronRight,
  FileText,
  Info,
  List,
  Scale,
} from "lucide-react";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import {
  getAdjacentLegalDocuments,
  LEGAL_NAV_ITEMS,
} from "@/lib/legal/documents";
import type { LegalDocumentDefinition } from "@/lib/legal/types";

const INLINE_LINK_MAP: Record<string, { href: string; label?: string }> = {
  "https://clientweb.inertiva.shop/contact": {
    href: "/contact",
    label: "https://clientweb.inertiva.shop/contact",
  },
  "https://clientweb.inertiva.shop": {
    href: "/",
    label: "https://clientweb.inertiva.shop",
  },
  "/terms": { href: "/terms" },
  "/privacy": { href: "/privacy" },
  "/acceptable-use": { href: "/acceptable-use" },
  "/cookies": { href: "/cookies" },
  "/dpa": { href: "/dpa" },
  "/subprocessors": { href: "/subprocessors" },
  "/contact": { href: "/contact" },
  "/login": { href: "/login" },
  "/conversations": { href: "/conversations" },
};

const INLINE_TOKEN_REGEX =
  /(https:\/\/clientweb\.inertiva\.shop\/contact|https:\/\/clientweb\.inertiva\.shop|\/(?:terms|privacy|acceptable-use|cookies|dpa|subprocessors|contact|login|conversations)\b)/g;

function renderTextWithInternalLinks(text: string): ReactNode {
  const parts = text.split(INLINE_TOKEN_REGEX);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    const match = INLINE_LINK_MAP[part];
    if (!match) {
      return <Fragment key={idx}>{part}</Fragment>;
    }
    return (
      <Link
        key={idx}
        href={match.href}
        className="font-medium text-blue-600 underline decoration-blue-600/35 underline-offset-4 transition-colors hover:text-blue-700 hover:decoration-blue-700 dark:text-blue-400 dark:decoration-blue-400/35 dark:hover:text-blue-300"
      >
        {match.label ?? part}
      </Link>
    );
  });
}

interface LegalDocumentShellProps {
  document: LegalDocumentDefinition;
}

export function LegalDocumentShell({ document }: LegalDocumentShellProps) {
  const { previous, next } = getAdjacentLegalDocuments(document.slug);

  return (
    <div className="min-h-dvh bg-[var(--cw-canvas)] text-[var(--cw-ink)]">
      <MarketingNavbar />

      {/* Legal Hero Header */}
      <header className="relative overflow-hidden border-b border-[var(--cw-border)] pb-10 pt-8 sm:pb-12 sm:pt-12">
        <div
          aria-hidden="true"
          className="cw-hero-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black_45%,transparent_80%)]"
        />
        <div
          aria-hidden="true"
          style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
          className="pointer-events-none absolute inset-0"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--cw-muted)]"
          >
            <Link
              href="/"
              className="transition-colors hover:text-[var(--cw-ink)]"
            >
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Legal</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="text-[var(--cw-ink)]">{document.title}</span>
          </nav>

          <div className="mt-5 max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              {document.eyebrow}
            </p>
            <h1 className="cw-text-balance mt-2 text-3xl font-semibold tracking-[-0.025em] text-[var(--cw-ink)] sm:text-4xl">
              {document.title}
            </h1>
            <p className="cw-text-pretty mt-3 text-base leading-relaxed text-[var(--cw-ink-secondary)]">
              {document.subtitle}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 py-1.5 font-medium text-[var(--cw-ink-secondary)]">
                <Calendar
                  className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
                <span>Last updated: {document.lastUpdated}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 py-1.5 font-medium text-[var(--cw-muted)]">
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Operational Draft · Subject to Legal Review</span>
              </span>
            </div>
          </div>

          {/* Mobile & Tablet Horizontal Legal Document Switcher */}
          <nav
            aria-label="Legal documents navigation"
            className="mt-7 flex gap-2 overflow-x-auto pb-1 lg:hidden"
          >
            {LEGAL_NAV_ITEMS.map((item) => {
              const active = item.slug === document.slug;
              return (
                <Link
                  key={item.slug}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "shrink-0 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs"
                      : "shrink-0 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 py-2 text-xs font-medium text-[var(--cw-ink-secondary)] transition-colors hover:border-[var(--cw-border-strong)] hover:text-[var(--cw-ink)]"
                  }
                >
                  {item.shortTitle}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Layout */}
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Desktop Left Sidebar Navigation */}
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block">
            <nav
              aria-label="Legal documents"
              className="cw-card space-y-1 p-3"
            >
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                Legal Documents
              </p>
              {LEGAL_NAV_ITEMS.map((item) => {
                const active = item.slug === document.slug;
                return (
                  <Link
                    key={item.slug}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "flex items-start gap-2.5 rounded-xl bg-[var(--cw-accent-tint)] px-3 py-2.5 text-sm font-semibold text-blue-700 dark:text-blue-300"
                        : "flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                    }
                  >
                    <FileText
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="leading-snug">{item.title}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="cw-card mt-4 space-y-2 p-4 text-xs leading-relaxed text-[var(--cw-muted)]">
              <p className="font-semibold text-[var(--cw-ink)]">
                Legal &amp; Privacy Inquiries
              </p>
              <p>
                Need a countersigned DPA, privacy export, or compliance review?
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                <span>Contact ClientWeb</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>

          {/* Main Legal Article */}
          <article className="min-w-0 space-y-8 lg:col-span-9 xl:col-span-6">
            {/* Compact Table of Contents for Mobile & Tablet/Laptop (< xl) */}
            {document.sections.length > 2 ? (
              <details className="cw-card p-4 xl:hidden">
                <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-[var(--cw-ink)]">
                  <span className="inline-flex items-center gap-2">
                    <List
                      className="h-4 w-4 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>Table of Contents ({document.sections.length} sections)</span>
                  </span>
                </summary>
                <ol className="mt-3 space-y-1.5 border-t border-[var(--cw-border)] pt-3 text-xs">
                  {document.sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="block rounded-lg px-2 py-1 text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}

            {/* Document Sections */}
            <div className="cw-card divide-y divide-[var(--cw-border)] p-6 sm:p-8">
              {document.sections.map((section, sectionIdx) => (
                <section
                  key={section.id}
                  id={section.id}
                  tabIndex={-1}
                  aria-labelledby={`${section.id}-heading`}
                  className={
                    sectionIdx === 0
                      ? "scroll-mt-24 pb-8 focus:outline-none"
                      : "scroll-mt-24 py-8 last:pb-0 focus:outline-none"
                  }
                >
                  <h2
                    id={`${section.id}-heading`}
                    className="cw-text-balance text-lg font-semibold tracking-[-0.015em] text-[var(--cw-ink)] sm:text-xl"
                  >
                    {section.title}
                  </h2>

                  <div className="mt-3.5 space-y-3.5 text-sm leading-relaxed text-[var(--cw-ink-secondary)] sm:text-[15px]">
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p key={pIdx} className="cw-text-pretty">
                        {renderTextWithInternalLinks(paragraph)}
                      </p>
                    ))}
                  </div>

                  {section.bullets && section.bullets.length > 0 ? (
                    <ul className="mt-4 space-y-2.5 pl-4 text-sm leading-relaxed text-[var(--cw-ink-secondary)] sm:text-[15px]">
                      {section.bullets.map((bullet, bIdx) => (
                        <li key={bIdx} className="list-disc pl-1">
                          {bullet.label ? (
                            <strong className="font-semibold text-[var(--cw-ink)]">
                              {bullet.label}{" "}
                            </strong>
                          ) : null}
                          <span>{renderTextWithInternalLinks(bullet.text)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {section.table ? (
                    <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--cw-border)]">
                      <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
                        <caption className="sr-only">
                          {section.table.caption}
                        </caption>
                        <thead className="bg-[var(--cw-surface-subtle)] text-[var(--cw-ink)]">
                          <tr>
                            {section.table.headers.map((header) => (
                              <th
                                key={header}
                                scope="col"
                                className="border-b border-[var(--cw-border)] px-4 py-3 font-semibold"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)]">
                          {section.table.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={
                                    cIdx === 0
                                      ? "px-4 py-3 align-top font-medium text-[var(--cw-ink)]"
                                      : "px-4 py-3 align-top leading-relaxed"
                                  }
                                >
                                  {renderTextWithInternalLinks(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  {section.callout ? (
                    <div
                      className={
                        section.callout.tone === "warning"
                          ? "mt-5 rounded-xl border border-amber-200 bg-amber-50/75 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100"
                          : "mt-5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] p-4 text-xs leading-relaxed text-[var(--cw-ink-secondary)]"
                      }
                    >
                      <p className="flex items-center gap-1.5 font-semibold text-[var(--cw-ink)]">
                        <Info
                          className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400"
                          aria-hidden="true"
                        />
                        <span>{section.callout.title}</span>
                      </p>
                      <p className="mt-1.5">
                        {renderTextWithInternalLinks(section.callout.text)}
                      </p>
                    </div>
                  ) : null}
                </section>
              ))}
            </div>

            {/* Operational Draft Notice + Previous / Next Legal Navigation */}
            <div className="cw-card space-y-4 p-5 text-xs leading-relaxed text-[var(--cw-muted)]">
              <p>
                <strong className="font-semibold text-[var(--cw-ink)]">
                  Document status:
                </strong>{" "}
                This document is an initial operational draft prepared to
                reflect ClientWeb&apos;s current architecture and data flows. It
                is not formal legal advice and remains subject to review by
                qualified legal counsel and updates when full corporate entity
                details are published.
              </p>

              <div className="flex flex-col gap-3 border-t border-[var(--cw-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                {previous ? (
                  <Link
                    href={previous.href}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:text-[var(--cw-ink)]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{previous.title}</span>
                  </Link>
                ) : (
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:text-[var(--cw-ink)]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to ClientWeb</span>
                  </Link>
                )}

                {next ? (
                  <Link
                    href={next.href}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <span>Next: {next.title}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <span>Contact ClientWeb</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </article>

          {/* Desktop Right Sticky Table of Contents */}
          <aside className="hidden xl:sticky xl:top-24 xl:col-span-3 xl:block">
            <nav
              aria-label="On this page"
              className="cw-card space-y-1 p-4"
            >
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                On this page
              </p>
              <ol className="space-y-1 text-xs">
                {document.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block rounded-lg px-2 py-1.5 leading-snug text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
