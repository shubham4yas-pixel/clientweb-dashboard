"use client";

import { useMemo, useState, useTransition, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  HelpCircle,
  Info,
  Loader2,
  Package,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { updateKnowledgeBaseAction } from "@/app/actions/knowledge-base";
import { Card } from "@/components/ui/BrandLogo";
import { ErrorBanner } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  AI_INSTRUCTIONS_MAX_CHARS,
  composeAiInstructions,
  type BusinessKnowledgeBaseData,
  type KnowledgeBaseFaqItem,
  type KnowledgeBaseProductItem,
} from "@/lib/knowledge-base";

type KbTabId = "faqs" | "business_info" | "products" | "website" | "pdfs";

interface KbTabMeta {
  id: KbTabId;
  label: string;
  icon: typeof HelpCircle;
  summary: string;
  live: boolean;
}

const KB_TABS: KbTabMeta[] = [
  {
    id: "faqs",
    label: "FAQs",
    icon: HelpCircle,
    summary:
      "Question-and-answer pairs your WhatsApp assistant uses for accurate replies.",
    live: true,
  },
  {
    id: "business_info",
    label: "Business Info",
    icon: Building2,
    summary:
      "Operating hours, address, contact channels, and customer policies.",
    live: true,
  },
  {
    id: "products",
    label: "Products & Services",
    icon: Package,
    summary:
      "Key offerings, pricing tiers, and short descriptions for customer inquiries.",
    live: true,
  },
  {
    id: "website",
    label: "Website Sources",
    icon: Globe,
    summary: "Automated public webpage crawling for help center content.",
    live: false,
  },
  {
    id: "pdfs",
    label: "PDF Documents",
    icon: FileText,
    summary: "Brochures, menus, and policy PDF indexing.",
    live: false,
  },
];

interface KnowledgeBaseClientProps {
  clientId: string;
  businessName: string;
  canEdit: boolean;
  initialKnowledgeBase: BusinessKnowledgeBaseData;
  coreInstructionsLength: number;
  loadError?: string | null;
}

export function KnowledgeBaseClient({
  clientId,
  businessName,
  canEdit,
  initialKnowledgeBase,
  coreInstructionsLength,
  loadError = null,
}: KnowledgeBaseClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<KbTabId>("faqs");
  const [savedBaseline, setSavedBaseline] =
    useState<BusinessKnowledgeBaseData>(initialKnowledgeBase);
  const [kb, setKb] = useState<BusinessKnowledgeBaseData>(initialKnowledgeBase);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const isDirty = useMemo(
    () => JSON.stringify(kb) !== JSON.stringify(savedBaseline),
    [kb, savedBaseline],
  );

  const budget = useMemo(() => {
    const simulatedCore = "x".repeat(coreInstructionsLength);
    return composeAiInstructions(simulatedCore, kb);
  }, [coreInstructionsLength, kb]);

  const budgetPct = Math.min(
    100,
    Math.round((budget.totalLength / AI_INSTRUCTIONS_MAX_CHARS) * 100),
  );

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

  function addFaq() {
    if (!canEdit || kb.faqs.length >= 40) return;
    const nextItem: KnowledgeBaseFaqItem = {
      id: `faq-${Date.now()}-${kb.faqs.length + 1}`,
      question: "",
      answer: "",
    };
    setKb((prev) => ({ ...prev, faqs: [...prev.faqs, nextItem] }));
    setFeedback(null);
  }

  function updateFaq(id: string, field: "question" | "answer", value: string) {
    setKb((prev) => ({
      ...prev,
      faqs: prev.faqs.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeFaq(id: string) {
    setKb((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((item) => item.id !== id),
    }));
  }

  function addProduct() {
    if (!canEdit || kb.products.length >= 40) return;
    const nextItem: KnowledgeBaseProductItem = {
      id: `prod-${Date.now()}-${kb.products.length + 1}`,
      name: "",
      price: "",
      description: "",
    };
    setKb((prev) => ({ ...prev, products: [...prev.products, nextItem] }));
    setFeedback(null);
  }

  function updateProduct(
    id: string,
    field: "name" | "price" | "description",
    value: string,
  ) {
    setKb((prev) => ({
      ...prev,
      products: prev.products.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeProduct(id: string) {
    setKb((prev) => ({
      ...prev,
      products: prev.products.filter((item) => item.id !== id),
    }));
  }

  function handleReset() {
    setKb(savedBaseline);
    setFeedback(null);
  }

  function handleSave() {
    if (!canEdit) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await updateKnowledgeBaseAction({
        clientId,
        knowledgeBase: kb,
      });

      if (!result.ok) {
        setFeedback({ type: "error", text: result.message });
        return;
      }

      if (result.saved) {
        setKb(result.saved);
        setSavedBaseline(result.saved);
      }
      setFeedback({ type: "success", text: result.message });
      router.refresh();
    });
  }

  const currentTab = KB_TABS.find((t) => t.id === activeTab) ?? KB_TABS[0];

  return (
    <div className="space-y-6">
      {loadError ? (
        <ErrorBanner
          title="Could not load Knowledge Base"
          message={loadError}
        />
      ) : null}

      {!canEdit ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-2xl border border-blue-200/80 bg-blue-50/75 p-4 text-xs text-blue-950 dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-200"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
            aria-hidden="true"
          />
          <span>
            Your workspace role is read-only. Only business owners or admins can
            edit FAQs, business details, or products.
          </span>
        </div>
      ) : null}

      {/* Assistant sync status & character budget */}
      <Card className="p-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[var(--cw-ink)]">
              Synced with {businessName}&apos;s WhatsApp AI Assistant
            </p>
            <p className="mt-0.5 text-xs text-[var(--cw-muted)]">
              FAQs, business info, and offerings saved here are automatically
              included alongside your{" "}
              <Link
                href="/ai-assistant"
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                AI Assistant instructions
              </Link>{" "}
              and isolated to this workspace.
            </p>
          </div>
          <div className="shrink-0 text-right">
            <span
              className={`text-xs font-semibold tabular-nums ${
                budget.exceedsLimit
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-[var(--cw-ink)]"
              }`}
            >
              {budget.totalLength.toLocaleString("en-US")} /{" "}
              {AI_INSTRUCTIONS_MAX_CHARS.toLocaleString("en-US")} chars
            </span>
            <div
              aria-hidden="true"
              className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full bg-[var(--cw-surface-subtle)]"
            >
              <div
                style={{
                  width: `${budgetPct}%`,
                  backgroundImage: budget.exceedsLimit
                    ? undefined
                    : "var(--cw-grad-accent)",
                }}
                className={`h-full transition-all duration-200 ${
                  budget.exceedsLimit ? "bg-rose-600" : ""
                }`}
              />
            </div>
          </div>
        </div>
      </Card>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Category summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {KB_TABS.map((tab) => {
          const Icon = tab.icon;
          const isSelected = tab.id === activeTab;
          const countLabel =
            tab.id === "faqs"
              ? `${kb.faqs.length} saved`
              : tab.id === "products"
                ? `${kb.products.length} listed`
                : tab.id === "business_info"
                  ? [
                      kb.businessInfo.hours,
                      kb.businessInfo.location,
                      kb.businessInfo.contact,
                      kb.businessInfo.policies,
                    ].some((v) => v.trim().length > 0)
                    ? "Configured"
                    : "Not set"
                  : "Coming soon";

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
                  label={countLabel}
                  tone={tab.live ? (isSelected ? "info" : "success") : "neutral"}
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

      {/* Tabbed editor / preview */}
      <Card className="overflow-hidden">
        <div
          role="tablist"
          aria-label="Knowledge Base sections"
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
                  label={currentTab.live ? "Active" : "Coming soon"}
                  tone={currentTab.live ? "success" : "neutral"}
                  withIcon={false}
                />
              </div>
              <p className="mt-1 text-sm text-[var(--cw-muted)]">
                {currentTab.summary}
              </p>
            </div>

            {currentTab.id === "faqs" && canEdit ? (
              <button
                type="button"
                disabled={isPending || kb.faqs.length >= 40}
                onClick={addFaq}
                className="cw-btn-gradient inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add FAQ</span>
              </button>
            ) : null}

            {currentTab.id === "products" && canEdit ? (
              <button
                type="button"
                disabled={isPending || kb.products.length >= 40}
                onClick={addProduct}
                className="cw-btn-gradient inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Product / Service</span>
              </button>
            ) : null}
          </div>

          {/* 1. FAQs (Functional) */}
          {currentTab.id === "faqs" ? (
            <div className="mt-6 space-y-4">
              {kb.faqs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/50 p-8 text-center">
                  <p className="text-sm font-semibold text-[var(--cw-ink)]">
                    No FAQs configured yet
                  </p>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    Add common customer questions and approved answers so the
                    WhatsApp assistant never has to guess.
                  </p>
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={addFaq}
                      className="cw-btn-gradient mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add your first FAQ</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4">
                  {kb.faqs.map((faq, idx) => (
                    <div
                      key={faq.id}
                      className="rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/45 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--cw-muted)]">
                          FAQ #{idx + 1}
                        </span>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => removeFaq(faq.id)}
                            aria-label={`Remove FAQ ${idx + 1}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        ) : null}
                      </div>
                      <div className="space-y-3">
                        <div>
                          <label
                            htmlFor={`faq-q-${faq.id}`}
                            className="block text-xs font-medium text-[var(--cw-ink)]"
                          >
                            Question
                          </label>
                          <input
                            id={`faq-q-${faq.id}`}
                            type="text"
                            maxLength={300}
                            disabled={!canEdit || isPending}
                            value={faq.question}
                            onChange={(e) =>
                              updateFaq(faq.id, "question", e.target.value)
                            }
                            placeholder="e.g., What are your opening hours?"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`faq-a-${faq.id}`}
                            className="block text-xs font-medium text-[var(--cw-ink)]"
                          >
                            Approved Answer
                          </label>
                          <textarea
                            id={`faq-a-${faq.id}`}
                            rows={2}
                            maxLength={1200}
                            disabled={!canEdit || isPending}
                            value={faq.answer}
                            onChange={(e) =>
                              updateFaq(faq.id, "answer", e.target.value)
                            }
                            placeholder="e.g., We are open Monday through Saturday from 9:00 AM to 8:00 PM."
                            className="mt-1 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {/* 2. Business Info (Functional) */}
          {currentTab.id === "business_info" ? (
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="kb-hours"
                  className="block text-sm font-medium text-[var(--cw-ink)]"
                >
                  Operating hours
                </label>
                <input
                  id="kb-hours"
                  type="text"
                  maxLength={240}
                  disabled={!canEdit || isPending}
                  value={kb.businessInfo.hours}
                  onChange={(e) =>
                    setKb((prev) => ({
                      ...prev,
                      businessInfo: {
                        ...prev.businessInfo,
                        hours: e.target.value,
                      },
                    }))
                  }
                  placeholder="e.g., Mon–Sat 9:00 AM – 8:00 PM, Closed Sunday"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                />
              </div>

              <div>
                <label
                  htmlFor="kb-contact"
                  className="block text-sm font-medium text-[var(--cw-ink)]"
                >
                  Support contact / website
                </label>
                <input
                  id="kb-contact"
                  type="text"
                  maxLength={240}
                  disabled={!canEdit || isPending}
                  value={kb.businessInfo.contact}
                  onChange={(e) =>
                    setKb((prev) => ({
                      ...prev,
                      businessInfo: {
                        ...prev.businessInfo,
                        contact: e.target.value,
                      },
                    }))
                  }
                  placeholder="e.g., support@democafe.com · +91 98765 43210"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="kb-location"
                  className="block text-sm font-medium text-[var(--cw-ink)]"
                >
                  Location / service area
                </label>
                <input
                  id="kb-location"
                  type="text"
                  maxLength={300}
                  disabled={!canEdit || isPending}
                  value={kb.businessInfo.location}
                  onChange={(e) =>
                    setKb((prev) => ({
                      ...prev,
                      businessInfo: {
                        ...prev.businessInfo,
                        location: e.target.value,
                      },
                    }))
                  }
                  placeholder="e.g., 42 MG Road, Indiranagar, Bengaluru · Delivery within 5 km"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="kb-policies"
                  className="block text-sm font-medium text-[var(--cw-ink)]"
                >
                  Operating policies &amp; key rules
                </label>
                <textarea
                  id="kb-policies"
                  rows={4}
                  maxLength={2000}
                  disabled={!canEdit || isPending}
                  value={kb.businessInfo.policies}
                  onChange={(e) =>
                    setKb((prev) => ({
                      ...prev,
                      businessInfo: {
                        ...prev.businessInfo,
                        policies: e.target.value,
                      },
                    }))
                  }
                  placeholder="e.g., Booking deposits, cancellation window, delivery minimums, refund policy..."
                  className="mt-1.5 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                />
              </div>
            </div>
          ) : null}

          {/* 3. Products & Services (Functional) */}
          {currentTab.id === "products" ? (
            <div className="mt-6 space-y-4">
              {kb.products.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/50 p-8 text-center">
                  <p className="text-sm font-semibold text-[var(--cw-ink)]">
                    No products or services listed yet
                  </p>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    Add your offerings and pricing so the assistant gives
                    accurate answers without inventing prices.
                  </p>
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={addProduct}
                      className="cw-btn-gradient mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add first product or service</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4">
                  {kb.products.map((product, idx) => (
                    <div
                      key={product.id}
                      className="rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/45 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--cw-muted)]">
                          Offering #{idx + 1}
                        </span>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => removeProduct(product.id)}
                            aria-label={`Remove offering ${idx + 1}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        ) : null}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`prod-name-${product.id}`}
                            className="block text-xs font-medium text-[var(--cw-ink)]"
                          >
                            Name
                          </label>
                          <input
                            id={`prod-name-${product.id}`}
                            type="text"
                            maxLength={160}
                            disabled={!canEdit || isPending}
                            value={product.name}
                            onChange={(e) =>
                              updateProduct(product.id, "name", e.target.value)
                            }
                            placeholder="e.g., Cold Brew Bottle (250ml)"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`prod-price-${product.id}`}
                            className="block text-xs font-medium text-[var(--cw-ink)]"
                          >
                            Price / Tier
                          </label>
                          <input
                            id={`prod-price-${product.id}`}
                            type="text"
                            maxLength={80}
                            disabled={!canEdit || isPending}
                            value={product.price}
                            onChange={(e) =>
                              updateProduct(product.id, "price", e.target.value)
                            }
                            placeholder="e.g., ₹220"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label
                            htmlFor={`prod-desc-${product.id}`}
                            className="block text-xs font-medium text-[var(--cw-ink)]"
                          >
                            Description &amp; availability
                          </label>
                          <textarea
                            id={`prod-desc-${product.id}`}
                            rows={2}
                            maxLength={800}
                            disabled={!canEdit || isPending}
                            value={product.description}
                            onChange={(e) =>
                              updateProduct(
                                product.id,
                                "description",
                                e.target.value,
                              )
                            }
                            placeholder="e.g., 18-hour steeped single-origin Arabica, available daily in-store and for local delivery."
                            className="mt-1 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {/* 4. Website Sources (Honest v1 Preview) */}
          {currentTab.id === "website" ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 p-6">
              <p className="text-sm font-semibold text-[var(--cw-ink)]">
                Automated Website Crawling (Not Connected Yet)
              </p>
              <p className="mt-1 text-xs text-[var(--cw-muted)]">
                URL scraping and automatic sync are planned for a future release.
                For pilot onboarding, add key website details under{" "}
                <button
                  type="button"
                  onClick={() => setActiveTab("faqs")}
                  className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  FAQs
                </button>{" "}
                or{" "}
                <button
                  type="button"
                  onClick={() => setActiveTab("business_info")}
                  className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Business Info
                </button>
                .
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  disabled
                  aria-label="Website URL preview (coming soon)"
                  placeholder="https://yourbusiness.com/faq (Crawler not connected yet)"
                  className="min-h-10 flex-1 cursor-not-allowed rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 text-xs text-[var(--cw-muted)] opacity-75"
                />
                <button
                  type="button"
                  disabled
                  className="min-h-10 cursor-not-allowed rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 text-xs font-medium text-[var(--cw-muted)] opacity-75"
                >
                  Coming Soon
                </button>
              </div>
            </div>
          ) : null}

          {/* 5. PDF Documents (Honest v1 Preview) */}
          {currentTab.id === "pdfs" ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-muted)]">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[var(--cw-ink)]">
                PDF Document Ingestion (Not Connected Yet)
              </p>
              <p className="mt-1 max-w-md text-xs text-[var(--cw-muted)]">
                File upload and vector indexing are not enabled for the initial
                pilot. Paste menu/brochure highlights into{" "}
                <button
                  type="button"
                  onClick={() => setActiveTab("products")}
                  className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Products &amp; Services
                </button>{" "}
                or{" "}
                <Link
                  href="/ai-assistant"
                  className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  <span>AI Assistant</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
                .
              </p>
            </div>
          ) : null}
        </div>
      </Card>

      {/* Sticky save bar for live tabs */}
      {canEdit && currentTab.live ? (
        <div
          style={isDirty ? { boxShadow: "var(--cw-shadow-popover)" } : undefined}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition-all duration-150 ${
            isDirty
              ? "sticky bottom-4 z-20 border-blue-300/80 bg-[var(--cw-surface-elevated)]/95 backdrop-blur-md dark:border-blue-400/35"
              : "border-[var(--cw-border)] bg-[var(--cw-surface)]"
          }`}
        >
          <div className="text-xs text-[var(--cw-muted)]">
            {budget.exceedsLimit ? (
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                Character limit exceeded ({budget.totalLength.toLocaleString("en-US")} /{" "}
                {AI_INSTRUCTIONS_MAX_CHARS.toLocaleString("en-US")})
              </span>
            ) : isDirty ? (
              <span className="font-medium text-blue-700 dark:text-blue-300">
                You have unsaved Knowledge Base changes.
              </span>
            ) : (
              "Knowledge Base is in sync with your AI Assistant."
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!isDirty || isPending}
              onClick={handleReset}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              disabled={isPending || budget.exceedsLimit}
              onClick={handleSave}
              className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Save Knowledge Base</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
