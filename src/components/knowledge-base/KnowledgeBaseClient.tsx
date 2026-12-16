"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  FileText,
  Globe,
  HelpCircle,
  Info,
  Package,
  Plus,
  Upload,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { StatusBadge } from "@/components/ui/StatusBadge";

type KbTabId = "faqs" | "website" | "pdfs" | "products";

interface KbTabMeta {
  id: KbTabId;
  label: string;
  icon: typeof HelpCircle;
  summary: string;
  previewNote: string;
}

const KB_TABS: KbTabMeta[] = [
  {
    id: "faqs",
    label: "FAQs",
    icon: HelpCircle,
    summary:
      "Curated question-and-answer pairs for common customer questions, pricing, and store policies.",
    previewNote:
      "Automated FAQ storage and syncing are planned for an upcoming release.",
  },
  {
    id: "website",
    label: "Website Sources",
    icon: Globe,
    summary:
      "Public help center links and website pages indexed to ground assistant replies.",
    previewNote:
      "Automated web crawling and URL syncing are not connected yet.",
  },
  {
    id: "pdfs",
    label: "PDF Documents",
    icon: FileText,
    summary:
      "Brochures, menus, service guides, and handbooks parsed for quick customer answers.",
    previewNote:
      "Document uploads and text indexing are not connected yet.",
  },
  {
    id: "products",
    label: "Products & Services",
    icon: Package,
    summary:
      "Structured catalog of your offerings with descriptions, pricing, and availability.",
    previewNote:
      "Catalog storage and live inventory syncing are not connected yet.",
  },
];

export function KnowledgeBaseClient({
  businessName,
  hasAiInstructions,
}: {
  businessName: string;
  hasAiInstructions: boolean;
}) {
  const [activeTab, setActiveTab] = useState<KbTabId>("faqs");

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIdx =
      event.key === "ArrowRight"
        ? (idx + 1) % KB_TABS.length
        : (idx - 1 + KB_TABS.length) % KB_TABS.length;
    setActiveTab(KB_TABS[nextIdx].id);
  }

  const currentTab = KB_TABS.find((t) => t.id === activeTab) ?? KB_TABS[0];

  return (
    <div className="space-y-6">
      {/* Honest v1 preview notice */}
      <div
        role="note"
        style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
        className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 text-blue-950 sm:flex-row sm:items-center sm:justify-between dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-100"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600/12 text-blue-700 dark:bg-blue-400/20 dark:text-blue-300">
            <Info className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-blue-950 dark:text-blue-100">
              Preview workspace — automated knowledge syncing is coming soon
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-blue-900/90 dark:text-blue-200/85">
              This section outlines how knowledge sources for{" "}
              <span className="font-semibold">{businessName}</span> will be
              organized once document storage and crawling are connected.{" "}
              {hasAiInstructions
                ? "Your assistant currently uses your active Business Instructions."
                : "To guide your assistant today, add business details in AI Assistant."}
            </p>
          </div>
        </div>
        <Link
          href="/ai-assistant"
          className="cw-btn-gradient inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Edit AI Instructions</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Category summary grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KB_TABS.map((tab) => {
          const Icon = tab.icon;
          const isSelected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`group rounded-2xl border p-4 text-left transition-all duration-150 ${
                isSelected
                  ? "border-blue-400/70 bg-blue-50/75 shadow-sm ring-1 ring-blue-500/20 dark:border-blue-400/50 dark:bg-blue-500/12"
                  : "border-[var(--cw-border)] bg-[var(--cw-surface)] hover:-translate-y-0.5 hover:border-[var(--cw-border-strong)] hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  style={
                    isSelected
                      ? { backgroundImage: "var(--cw-grad-brand)" }
                      : undefined
                  }
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    isSelected
                      ? "text-white shadow-xs"
                      : "bg-[var(--cw-surface-subtle)] text-[var(--cw-muted)] group-hover:text-[var(--cw-ink)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <StatusBadge
                  label="Coming soon"
                  tone={isSelected ? "info" : "neutral"}
                  withIcon={false}
                />
              </div>
              <p className="mt-3 text-sm font-semibold text-[var(--cw-ink)]">
                {tab.label}
              </p>
              <p className="mt-1 line-clamp-2 text-xs text-[var(--cw-muted)]">
                {tab.summary}
              </p>
            </button>
          );
        })}
      </div>

      {/* Tabbed workspace foundation */}
      <Card className="overflow-hidden">
        <div
          role="tablist"
          aria-label="Knowledge Base sources"
          className="scroll-thin flex overflow-x-auto border-b border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/60 px-3 pt-2"
        >
          {KB_TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                role="tab"
                id={`kb-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`kb-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                  selected
                    ? "border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300"
                    : "border-transparent text-[var(--cw-muted)] hover:text-[var(--cw-ink)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div
          key={currentTab.id}
          role="tabpanel"
          id={`kb-panel-${currentTab.id}`}
          aria-labelledby={`kb-tab-${currentTab.id}`}
          className="cw-page-enter p-6"
        >
          <div className="flex flex-col gap-3 border-b border-[var(--cw-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                  {currentTab.label}
                </h2>
                <StatusBadge
                  label="Not yet connected"
                  tone="neutral"
                  withIcon={false}
                />
              </div>
              <p className="mt-1 text-sm text-[var(--cw-muted)]">
                {currentTab.summary}
              </p>
            </div>
            <button
              type="button"
              disabled
              title="Backend storage is not connected yet"
              className="inline-flex min-h-10 shrink-0 cursor-not-allowed items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--cw-muted)] opacity-75"
            >
              {currentTab.id === "pdfs" ? (
                <Upload className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {currentTab.id === "faqs"
                  ? "Add FAQ (Preview)"
                  : currentTab.id === "website"
                    ? "Add Website (Preview)"
                    : currentTab.id === "pdfs"
                      ? "Upload PDF (Preview)"
                      : "Add Item (Preview)"}
              </span>
            </button>
          </div>

          {currentTab.id === "faqs" ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 p-6">
                <p className="text-sm font-semibold text-[var(--cw-ink)]">
                  Planned FAQ Entry Format
                </p>
                <p className="mt-1 text-xs text-[var(--cw-muted)]">
                  {currentTab.previewNote} Each FAQ item will map a frequent
                  customer question to an approved response and toggle status.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                      Customer Question
                    </p>
                    <p className="mt-1 text-xs text-[var(--cw-ink-secondary)]">
                      Common phrasing or inquiry topic
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                      Approved Answer
                    </p>
                    <p className="mt-1 text-xs text-[var(--cw-ink-secondary)]">
                      Verified wording or handoff rule
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                      Availability
                    </p>
                    <p className="mt-1 text-xs text-[var(--cw-ink-secondary)]">
                      Planned for future release
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {currentTab.id === "website" ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 p-6">
                <p className="text-sm font-semibold text-[var(--cw-ink)]">
                  Planned Website Source Indexing
                </p>
                <p className="mt-1 text-xs text-[var(--cw-muted)]">
                  {currentTab.previewNote} You will be able to register trusted
                  URLs and refresh page content for your assistant.
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    disabled
                    aria-label="Website URL preview (coming soon)"
                    placeholder="https://yourbusiness.com/faq (Coming soon)"
                    className="min-h-10 flex-1 cursor-not-allowed rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 text-xs text-[var(--cw-muted)] opacity-75"
                  />
                  <button
                    type="button"
                    disabled
                    className="min-h-10 cursor-not-allowed rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 text-xs font-medium text-[var(--cw-muted)] opacity-75"
                  >
                    Connect Crawler (Preview)
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {currentTab.id === "pdfs" ? (
            <div className="mt-6 space-y-4">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-muted)]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[var(--cw-ink)]">
                  PDF Document Uploads Coming Soon
                </p>
                <p className="mt-1 max-w-md text-xs text-[var(--cw-muted)]">
                  {currentTab.previewNote} This preview area does not accept or
                  upload files yet.
                </p>
              </div>
            </div>
          ) : null}

          {currentTab.id === "products" ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 p-6">
                <p className="text-sm font-semibold text-[var(--cw-ink)]">
                  Planned Product &amp; Service Catalog
                </p>
                <p className="mt-1 text-xs text-[var(--cw-muted)]">
                  {currentTab.previewNote} Structured rows will store item
                  names, descriptions, pricing, and availability.
                </p>
                <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)]">
                  <table className="w-full min-w-[34rem] text-left text-xs">
                    <caption className="sr-only">
                      Planned product and service catalog schema
                    </caption>
                    <thead className="border-b border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/80 text-[var(--cw-muted)]">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 font-semibold">
                          Item Name
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-semibold">
                          Description
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-semibold">
                          Price / Tier
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-semibold">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-6 text-center text-[var(--cw-muted)]"
                        >
                          Catalog syncing is not connected yet. Include key
                          products or services in{" "}
                          <Link
                            href="/ai-assistant"
                            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            AI Assistant → Business Instructions
                          </Link>
                          .
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
