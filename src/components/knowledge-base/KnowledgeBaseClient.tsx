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
  notConnectedNote: string;
}

const KB_TABS: KbTabMeta[] = [
  {
    id: "faqs",
    label: "FAQs",
    icon: HelpCircle,
    summary:
      "Structured question-and-answer pairs for common customer inquiries, pricing questions, and support policies.",
    notConnectedNote:
      "FAQ database table and sync pipeline are not connected in v1.",
  },
  {
    id: "website",
    label: "Website Information",
    icon: Globe,
    summary:
      "Public domain URLs, help center pages, and company pages indexed for grounded AI answers.",
    notConnectedNote:
      "Automated web crawling and URL ingestion are not connected in v1.",
  },
  {
    id: "pdfs",
    label: "PDF Documents",
    icon: FileText,
    summary:
      "Brochures, menus, service guides, and policy PDFs chunked for semantic retrieval.",
    notConnectedNote:
      "File storage upload and PDF text extraction are not connected in v1.",
  },
  {
    id: "products",
    label: "Product & Service Info",
    icon: Package,
    summary:
      "Structured catalog of offerings with names, descriptions, pricing, and availability notes.",
    notConnectedNote:
      "Catalog storage and live inventory sync are not connected in v1.",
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

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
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
      {/* Honest v1 disclaimer */}
      <div
        role="note"
        className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-amber-950">
              Foundation Preview — Backend Ingestion Not Connected Yet
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
              This Knowledge Base module defines the v1 UI structure for{" "}
              <span className="font-medium">{businessName}</span>. Storage
              tables, file uploads, website crawling, and vector indexing are
              not yet connected.{" "}
              {hasAiInstructions
                ? "Your assistant currently uses the active instructions saved in AI Assistant."
                : "Use AI Assistant → Business Instructions to supply live context today."}
            </p>
          </div>
        </div>
        <Link
          href="/ai-assistant"
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100/60"
        >
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Manage AI Instructions</span>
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
              className={`rounded-xl border p-4 text-left transition-colors ${
                isSelected
                  ? "border-blue-300 bg-blue-50/60 shadow-xs"
                  : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    isSelected
                      ? "bg-[#0B1528] text-blue-300"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <StatusBadge label="Not Connected" tone="warning" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900">
                {tab.label}
              </p>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600">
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
          className="flex overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 pt-2"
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
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`kb-panel-${currentTab.id}`}
          aria-labelledby={`kb-tab-${currentTab.id}`}
          className="p-6"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {currentTab.label}
                </h2>
                <StatusBadge label="Feature not connected" tone="warning" />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {currentTab.summary}
              </p>
            </div>
            <button
              type="button"
              disabled
              title="Coming soon — backend storage is not connected yet"
              className="inline-flex min-h-10 shrink-0 cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-500"
            >
              {currentTab.id === "pdfs" ? (
                <Upload className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {currentTab.id === "faqs"
                  ? "Add FAQ (Unavailable)"
                  : currentTab.id === "website"
                    ? "Add Website URL (Unavailable)"
                    : currentTab.id === "pdfs"
                      ? "Upload PDF (Unavailable)"
                      : "Add Product / Service (Unavailable)"}
              </span>
            </button>
          </div>

          {currentTab.id === "faqs" ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6">
                <p className="text-sm font-semibold text-slate-800">
                  Planned FAQ Entry Structure
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {currentTab.notConnectedNote} When connected, each FAQ row
                  will store a customer question, canonical answer, and active
                  toggle scoped to your{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px]">
                    client_id
                  </code>
                  .
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Question
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Customer prompt or common inquiry
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Approved Answer
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Verified response or escalation rule
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Status
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Not connected in v1
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {currentTab.id === "website" ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6">
                <p className="text-sm font-semibold text-slate-800">
                  Planned Website Source Indexing
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {currentTab.notConnectedNote} Future releases will let you
                  register domain URLs, inspect crawl timestamps, and refresh
                  page snapshots.
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    disabled
                    aria-label="Website URL preview (disabled in v1)"
                    placeholder="https://yourbusiness.com/faq (Crawler not connected yet)"
                    className="min-h-10 flex-1 cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs text-slate-500"
                  />
                  <button
                    type="button"
                    disabled
                    className="min-h-10 cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-4 text-xs font-medium text-slate-500"
                  >
                    Connect Crawler (Coming Soon)
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {currentTab.id === "pdfs" ? (
            <div className="mt-6 space-y-4">
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  PDF Document Ingestion Not Connected Yet
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-600">
                  {currentTab.notConnectedNote} This dropzone is a v1 preview
                  only and does not upload files to Supabase Storage or an
                  embedding worker.
                </p>
              </div>
            </div>
          ) : null}

          {currentTab.id === "products" ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6">
                <p className="text-sm font-semibold text-slate-800">
                  Planned Product &amp; Service Catalog
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {currentTab.notConnectedNote} Structured product rows will
                  include item name, description, pricing, availability status,
                  and search keywords.
                </p>
                <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <caption className="sr-only">
                      Planned product and service catalog schema
                    </caption>
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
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
                          Integration Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          No catalog backend connected in v1. Add product
                          highlights in{" "}
                          <Link
                            href="/ai-assistant"
                            className="font-medium text-blue-600 hover:underline"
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
