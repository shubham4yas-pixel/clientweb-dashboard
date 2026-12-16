"use client";

import { useState, type KeyboardEvent } from "react";
import {
  Bot,
  Brain,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  HelpCircle,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

type ShowcaseTabId = "conversations" | "customers" | "knowledge" | "assistant";

interface ShowcaseTab {
  id: ShowcaseTabId;
  label: string;
  caption: string;
  icon: typeof MessageSquare;
}

const SHOWCASE_TABS: ShowcaseTab[] = [
  {
    id: "conversations",
    label: "Conversations",
    caption:
      "WhatsApp-style split inbox reading persistent message history with customer memory highlights.",
    icon: MessageSquare,
  },
  {
    id: "customers",
    label: "Customer Context",
    caption:
      "Distinct customer directory enriched with saved communication preferences and profile notes.",
    icon: Brain,
  },
  {
    id: "knowledge",
    label: "Knowledge Base",
    caption:
      "Manage business FAQs, operating hours, policies, and products & services synced directly to the AI.",
    icon: HelpCircle,
  },
  {
    id: "assistant",
    label: "AI Assistant",
    caption:
      "Configure business instructions, business category, strict response scope, and fallback messages.",
    icon: Bot,
  },
];

export function ProductShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>("conversations");
  const currentTab =
    SHOWCASE_TABS.find((tab) => tab.id === activeTab) ?? SHOWCASE_TABS[0];

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight"
        ? (index + 1) % SHOWCASE_TABS.length
        : (index - 1 + SHOWCASE_TABS.length) % SHOWCASE_TABS.length;
    setActiveTab(SHOWCASE_TABS[nextIndex].id);
  }

  return (
    <div className="space-y-6">
      {/* Tab switcher */}
      <div
        role="tablist"
        aria-label="ClientWeb dashboard capabilities"
        className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {SHOWCASE_TABS.map((tab, index) => {
          const Icon = tab.icon;
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`showcase-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`showcase-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={`group flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 ${
                selected
                  ? "border-blue-500/60 bg-[var(--cw-surface)] shadow-[var(--cw-shadow-hover)] ring-1 ring-blue-500/25"
                  : "border-[var(--cw-border)] bg-[var(--cw-surface)]/70 hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface)]"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  selected
                    ? "cw-btn-gradient text-white"
                    : "bg-[var(--cw-surface-subtle)] text-[var(--cw-muted)] group-hover:text-[var(--cw-ink)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--cw-ink)]">
                  {tab.label}
                </span>
                <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--cw-muted)]">
                  {tab.caption}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Dashboard Frame */}
      <div
        role="tabpanel"
        id={`showcase-panel-${currentTab.id}`}
        aria-labelledby={`showcase-tab-${currentTab.id}`}
        className="overflow-hidden rounded-2xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] shadow-[var(--cw-shadow-popover)]"
      >
        {/* Window Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="ml-2 rounded-md border border-[var(--cw-border)] bg-[var(--cw-surface)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--cw-muted)]">
              clientweb / {currentTab.id}
            </span>
          </div>
          <span className="text-xs font-medium text-[var(--cw-muted)]">
            Illustrative Dashboard Interface Preview
          </span>
        </div>

        <div className="bg-[var(--cw-canvas)] p-4 sm:p-6">
          {activeTab === "conversations" ? <ConversationsPreview /> : null}
          {activeTab === "customers" ? <CustomerContextPreview /> : null}
          {activeTab === "knowledge" ? <KnowledgeBasePreview /> : null}
          {activeTab === "assistant" ? <AiAssistantPreview /> : null}
        </div>
      </div>
    </div>
  );
}

function ConversationsPreview() {
  return (
    <div className="cw-page-enter grid overflow-hidden rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] lg:grid-cols-12">
      {/* Left contact list */}
      <div className="border-b border-[var(--cw-border)] lg:col-span-5 lg:border-b-0 lg:border-r">
        <div className="border-b border-[var(--cw-border)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--cw-ink)]">
              Customer Threads
            </span>
            <span className="rounded-full bg-[var(--cw-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--cw-muted)]">
              Read-only view
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--cw-muted)]">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Search customer name or number...</span>
          </div>
        </div>

        <div className="divide-y divide-[var(--cw-border)]">
          <div className="flex items-start gap-3 bg-blue-50/75 p-3.5 dark:bg-blue-500/10">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
              AM
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-[var(--cw-ink)]">
                  Aarav Mehta
                </p>
                <span className="text-[10px] text-[var(--cw-muted)]">2m ago</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[var(--cw-ink-secondary)]">
                AI: Got it — weekend brunch starts at 8:30 AM.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cw-surface-subtle)] text-xs font-semibold text-[var(--cw-ink-secondary)]">
              RK
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-[var(--cw-ink)]">
                  Riya Kapoor
                </p>
                <span className="text-[10px] text-[var(--cw-muted)]">1h ago</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[var(--cw-muted)]">
                Customer: Do you offer lactose-free milk options?
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cw-surface-subtle)] text-xs font-semibold text-[var(--cw-ink-secondary)]">
              +91
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-mono text-xs font-medium text-[var(--cw-ink)]">
                  +91 98201 ••••18
                </p>
                <span className="text-[10px] text-[var(--cw-muted)]">
                  Yesterday
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[var(--cw-muted)]">
                AI: Our delivery policy covers a 5 km radius.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right message timeline */}
      <div className="flex flex-col justify-between lg:col-span-7">
        <div className="border-b border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/50 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                AM
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--cw-ink)]">
                  Aarav Mehta
                </p>
                <p className="font-mono text-[10px] text-[var(--cw-muted)]">
                  wa_id • +91 98112 ••••45
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Prefers concise replies
            </span>
          </div>
        </div>

        <div className="space-y-3 p-4">
          <div className="flex justify-start">
            <div className="max-w-[82%] rounded-2xl rounded-tl-sm border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--cw-ink)]">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-[var(--cw-muted)]">
                <User className="h-3 w-3" aria-hidden="true" />
                <span>Customer · 10:14 AM</span>
              </div>
              Please keep answers short. What time does weekend brunch start?
            </div>
          </div>

          <div className="flex justify-end">
            <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[#102454] px-3.5 py-2.5 text-xs text-white shadow-xs dark:bg-blue-600">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-blue-200">
                <Bot className="h-3 w-3" aria-hidden="true" />
                <span>AI Assistant · 10:14 AM</span>
              </div>
              Weekend brunch runs Saturday and Sunday from 8:30 AM to 2:00 PM.
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/40 px-4 py-2.5 text-[11px] text-[var(--cw-muted)]">
          Read-only workspace transcript backed by `whatsapp_messages`.
        </div>
      </div>
    </div>
  );
}

function CustomerContextPreview() {
  return (
    <div className="cw-page-enter grid gap-4 md:grid-cols-12">
      <div className="space-y-3 md:col-span-7">
        <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--cw-ink)]">
                Riya Kapoor
              </p>
              <p className="font-mono text-[11px] text-[var(--cw-muted)]">
                +91 98201 ••••82
              </p>
            </div>
            <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
              Memory Active
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[11px] text-blue-700 dark:text-blue-300">
              style: concise
            </span>
            <span className="rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--cw-ink-secondary)]">
              Prefers oat milk options
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--cw-ink)]">
                Vikram Patel
              </p>
              <p className="font-mono text-[11px] text-[var(--cw-muted)]">
                +91 97114 ••••09
              </p>
            </div>
            <span className="rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--cw-muted)]">
              Detailed preference
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[11px] text-blue-700 dark:text-blue-300">
              style: detailed
            </span>
            <span className="rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--cw-ink-secondary)]">
              Recurring bulk catering inquiries
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4 md:col-span-5">
        <div className="flex items-center gap-2 border-b border-[var(--cw-border)] pb-3">
          <Brain
            className="h-4 w-4 text-blue-600 dark:text-blue-400"
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-[var(--cw-ink)]">
            Customer Context Panel
          </p>
        </div>
        <div className="mt-3 space-y-3 text-xs">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
              Saved Memory
            </p>
            <p className="mt-1 rounded-lg bg-[var(--cw-surface-subtle)] p-2.5 text-[var(--cw-ink-secondary)]">
              Customer name is Riya Kapoor. Usually asks about vegan pastry
              availability and oat milk espresso options.
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
              Guardrails Enforced
            </p>
            <p className="mt-1 text-[11px] text-[var(--cw-muted)]">
              Sensitive payment/ID details are excluded from automatic extraction
              and memories are strictly scoped per business tenant.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function KnowledgeBasePreview() {
  return (
    <div className="cw-page-enter space-y-4">
      <div className="flex flex-wrap gap-2">
        <span className="cw-btn-gradient inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          FAQs (Live)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)]">
          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          Business Info (Live)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)]">
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
          Products &amp; Services (Live)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)] px-3 py-1.5 text-xs text-[var(--cw-muted)]">
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          Website Crawl (Preview)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)] px-3 py-1.5 text-xs text-[var(--cw-muted)]">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          PDF Docs (Preview)
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              FAQ Entry
            </span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-500"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-xs font-semibold text-[var(--cw-ink)]">
            Q: Do you take group table bookings on weekends?
          </p>
          <p className="mt-1 text-xs text-[var(--cw-ink-secondary)]">
            A: Walk-ins are welcome for tables under 6 guests. Larger groups can
            request availability here and our team confirms directly.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Business Information
            </span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-500"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-xs font-semibold text-[var(--cw-ink)]">
            Hours, Address &amp; Delivery Radius
          </p>
          <p className="mt-1 text-xs text-[var(--cw-ink-secondary)]">
            Stored directly in workspace instructions with automatic 10,000-char
            prompt budget tracking so core assistant behavior stays intact.
          </p>
        </div>
      </div>
    </div>
  );
}

function AiAssistantPreview() {
  return (
    <div className="cw-page-enter grid gap-4 md:grid-cols-12">
      <div className="space-y-3 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4 md:col-span-7">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium text-[var(--cw-muted)]">
              Business Category
            </p>
            <div className="mt-1 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--cw-ink)]">
              Hospitality &amp; Cafe
            </div>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--cw-muted)]">
              Workspace Access
            </p>
            <div className="mt-1 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--cw-ink)]">
              Owner / Admin Editable
            </div>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--cw-muted)]">
            Response Scope
          </p>
          <div className="mt-1 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3 py-2 text-xs text-[var(--cw-ink-secondary)]">
            Answer customer questions about our cafe menu, opening hours,
            seating, and store policies only.
          </div>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--cw-muted)]">
            Fallback Message (Out of Scope)
          </p>
          <div className="mt-1 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3 py-2 text-xs text-[var(--cw-ink-secondary)]">
            I can help with questions about Demo Cafe&apos;s menu, hours, and
            policies. What would you like to know?
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4 md:col-span-5">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--cw-ink)]">
            <ShieldCheck
              className="h-4 w-4 text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
            <span>Tenant Isolation &amp; Role Guard</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
            Every workspace maintains independent instructions, settings, and
            WhatsApp Phone Number ID routing. Staff members can inspect live
            threads with read-only settings access while owners manage edits.
          </p>
        </div>

        <div className="mt-4 rounded-lg border border-blue-500/20 bg-blue-500/8 p-3 text-[11px] text-blue-900 dark:text-blue-200">
          Knowledge Base entries remain preserved when updating core AI
          instructions.
        </div>
      </div>
    </div>
  );
}
