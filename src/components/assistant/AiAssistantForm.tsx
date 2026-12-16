"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Info,
  Loader2,
  RotateCcw,
  Save,
} from "lucide-react";
import { updateAiAssistantAction } from "@/app/actions/assistant";
import { Card } from "@/components/ui/BrandLogo";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime } from "@/lib/formatters";

interface AiAssistantFormProps {
  clientId: string;
  businessName: string;
  canEdit: boolean;
  initialAiInstructions: string;
  kbSectionLength?: number;
  kbEntryCount?: number;
  initialBusinessType: string;
  initialResponseScope: string;
  initialFallbackMessage: string;
  lastUpdatedAt: string | null;
}

const BUSINESS_TYPE_PRESETS = [
  "E-commerce & Retail",
  "Clinic / Healthcare",
  "Real Estate",
  "SaaS / Software",
  "Hospitality & Travel",
  "Professional Services",
];

export function AiAssistantForm({
  clientId,
  businessName,
  canEdit,
  initialAiInstructions,
  kbSectionLength = 0,
  kbEntryCount = 0,
  initialBusinessType,
  initialResponseScope,
  initialFallbackMessage,
  lastUpdatedAt,
}: AiAssistantFormProps) {
  const router = useRouter();
  const [aiInstructions, setAiInstructions] = useState(initialAiInstructions);
  const [businessType, setBusinessType] = useState(initialBusinessType);
  const [responseScope, setResponseScope] = useState(initialResponseScope);
  const [fallbackMessage, setFallbackMessage] = useState(initialFallbackMessage);
  const [updatedAt, setUpdatedAt] = useState(lastUpdatedAt);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const isDirty =
    aiInstructions !== initialAiInstructions ||
    businessType !== initialBusinessType ||
    responseScope !== initialResponseScope ||
    fallbackMessage !== initialFallbackMessage;

  function handleReset() {
    setAiInstructions(initialAiInstructions);
    setBusinessType(initialBusinessType);
    setResponseScope(initialResponseScope);
    setFallbackMessage(initialFallbackMessage);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;

    setFeedback(null);
    startTransition(async () => {
      const result = await updateAiAssistantAction({
        clientId,
        aiInstructions,
        businessType,
        responseScope,
        fallbackMessage,
      });

      if (!result.ok) {
        setFeedback({ type: "error", text: result.message });
        return;
      }

      if (result.updatedAt) {
        setUpdatedAt(result.updatedAt);
      }
      setFeedback({ type: "success", text: result.message });
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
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
              Your role has read-only access here. Only workspace owners or
              admins can update AI Assistant settings.
            </span>
          </div>
        ) : null}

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

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Business Identity */}
          <Card className="p-6">
            <div className="border-b border-[var(--cw-border)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue-600 dark:text-blue-400">
                Step 1 · Identity
              </p>
              <h2 className="mt-1 text-base font-semibold text-[var(--cw-ink)]">
                Business Category &amp; Tone
              </h2>
            </div>

            <div className="mt-5">
              <label
                htmlFor="business-type"
                className="block text-sm font-medium text-[var(--cw-ink)]"
              >
                Business type
              </label>
              <p
                id="business-type-hint"
                className="mt-1 text-xs text-[var(--cw-muted)]"
              >
                Helps the AI choose appropriate terminology and customer
                service tone.
              </p>
              <input
                id="business-type"
                name="business_type"
                type="text"
                maxLength={120}
                disabled={!canEdit || isPending}
                aria-describedby="business-type-hint"
                value={businessType}
                onChange={(event) => setBusinessType(event.target.value)}
                placeholder="e.g., Specialty Coffee Roastery, Dental Clinic, SaaS Support"
                className="mt-2 min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-base text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)] sm:text-sm"
              />
              {canEdit ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {BUSINESS_TYPE_PRESETS.map((preset) => {
                    const active = businessType === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={isPending}
                        onClick={() => setBusinessType(preset)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-all duration-150 ${
                          active
                            ? "cw-btn-gradient border-transparent text-white"
                            : "border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)] hover:border-[var(--cw-border-strong)] hover:text-[var(--cw-ink)]"
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </Card>

          {/* Section 2: Core Instructions */}
          <Card className="p-6">
            <div className="border-b border-[var(--cw-border)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue-600 dark:text-blue-400">
                Step 2 · Knowledge &amp; Persona
              </p>
              <h2 className="mt-1 text-base font-semibold text-[var(--cw-ink)]">
                Core Business Instructions
              </h2>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ai-instructions"
                  className="block text-sm font-medium text-[var(--cw-ink)]"
                >
                  Assistant instructions
                </label>
                <span className="text-xs text-[var(--cw-muted)] tabular-nums">
                  {aiInstructions.length.toLocaleString("en-US")}
                  {kbSectionLength > 0
                    ? ` (+${kbSectionLength.toLocaleString("en-US")} KB)`
                    : ""}{" "}
                  / 10,000
                </span>
              </div>
              <p
                id="ai-instructions-hint"
                className="mt-1 text-xs text-[var(--cw-muted)]"
              >
                Include your products, opening hours, pricing notes, policies,
                and preferred reply style.
              </p>
              <textarea
                id="ai-instructions"
                name="ai_instructions"
                rows={8}
                maxLength={10000}
                disabled={!canEdit || isPending}
                aria-describedby="ai-instructions-hint"
                value={aiInstructions}
                onChange={(event) => setAiInstructions(event.target.value)}
                placeholder="Describe what your business offers, tone of voice, pricing policies, hours, and booking or support steps..."
                className="mt-2 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-3 text-base leading-relaxed text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)] sm:text-sm"
              />
            </div>
          </Card>

          {/* Section 3: Guardrails & Escalation */}
          <Card className="p-6">
            <div className="border-b border-[var(--cw-border)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue-600 dark:text-blue-400">
                Step 3 · Guardrails
              </p>
              <h2 className="mt-1 text-base font-semibold text-[var(--cw-ink)]">
                Response Boundaries &amp; Human Handoff
              </h2>
            </div>

            <div className="mt-5 space-y-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="response-scope"
                    className="block text-sm font-medium text-[var(--cw-ink)]"
                  >
                    Response scope
                  </label>
                  <span className="text-xs text-[var(--cw-muted)] tabular-nums">
                    {responseScope.length.toLocaleString("en-US")} / 2,000
                  </span>
                </div>
                <p
                  id="response-scope-hint"
                  className="mt-1 text-xs text-[var(--cw-muted)]"
                >
                  Specify which questions the assistant can answer on its own
                  and which require a human teammate.
                </p>
                <textarea
                  id="response-scope"
                  name="response_scope"
                  rows={4}
                  maxLength={2000}
                  disabled={!canEdit || isPending}
                  aria-describedby="response-scope-hint"
                  value={responseScope}
                  onChange={(event) => setResponseScope(event.target.value)}
                  placeholder="e.g., Answer FAQs, product availability, and store hours. Escalate refund disputes, billing edits, or medical advice to human support."
                  className="mt-2 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-base leading-relaxed text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)] sm:text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="fallback-message"
                    className="block text-sm font-medium text-[var(--cw-ink)]"
                  >
                    Fallback handoff message
                  </label>
                  <span className="text-xs text-[var(--cw-muted)] tabular-nums">
                    {fallbackMessage.length.toLocaleString("en-US")} / 1,500
                  </span>
                </div>
                <p
                  id="fallback-message-hint"
                  className="mt-1 text-xs text-[var(--cw-muted)]"
                >
                  Sent automatically when a question falls outside the
                  assistant&apos;s scope or needs human help.
                </p>
                <textarea
                  id="fallback-message"
                  name="fallback_message"
                  rows={3}
                  maxLength={1500}
                  disabled={!canEdit || isPending}
                  aria-describedby="fallback-message-hint"
                  value={fallbackMessage}
                  onChange={(event) => setFallbackMessage(event.target.value)}
                  placeholder="e.g., Thanks for reaching out! I want to make sure you get accurate help — a team member will follow up with you shortly."
                  className="mt-2 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-base leading-relaxed text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)] sm:text-sm"
                />
              </div>
            </div>
          </Card>

          {canEdit ? (
            <div
              style={isDirty ? { boxShadow: "var(--cw-shadow-popover)" } : undefined}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition-all duration-150 ${
                isDirty
                  ? "sticky bottom-4 z-20 border-blue-300/80 bg-[var(--cw-surface-elevated)]/95 backdrop-blur-md dark:border-blue-400/35"
                  : "border-[var(--cw-border)] bg-[var(--cw-surface)]"
              }`}
            >
              <div className="text-xs text-[var(--cw-muted)]">
                {isDirty ? (
                  <span className="font-medium text-blue-700 dark:text-blue-300">
                    You have unsaved changes.
                  </span>
                ) : updatedAt ? (
                  `Last saved ${formatDateTime(updatedAt)}`
                ) : (
                  "All changes saved"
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
                  type="submit"
                  disabled={isPending}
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
                      <span>Save Settings</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : null}
        </form>
      </div>

      {/* Right column: sticky summary & fallback preview */}
      <div className="space-y-6 lg:col-span-4">
        <div className="space-y-6 lg:sticky lg:top-24">
          <Card className="relative overflow-hidden p-5">
            <div
              aria-hidden="true"
              style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
              className="pointer-events-none absolute inset-x-0 top-0 h-16"
            />
            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  style={{ backgroundImage: "var(--cw-grad-accent)" }}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                  Assistant Summary
                </h2>
              </div>
              <StatusBadge
                label={aiInstructions.trim() ? "Configured" : "Incomplete"}
                tone={aiInstructions.trim() ? "success" : "warning"}
              />
            </div>

            <dl className="mt-4 space-y-3 border-t border-[var(--cw-border)] pt-4 text-xs">
              <div>
                <dt className="text-[var(--cw-muted)]">Workspace</dt>
                <dd className="mt-0.5 font-medium text-[var(--cw-ink)]">
                  {businessName}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--cw-muted)]">Business Category</dt>
                <dd className="mt-0.5 font-medium text-[var(--cw-ink)]">
                  {businessType.trim() || "Not specified"}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--cw-muted)]">Instructions</dt>
                <dd className="mt-0.5 font-medium text-[var(--cw-ink)] tabular-nums">
                  {aiInstructions.trim()
                    ? `${aiInstructions.trim().length.toLocaleString("en-US")} characters configured`
                    : "No instructions added"}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--cw-muted)]">Knowledge Base</dt>
                <dd className="mt-0.5 flex items-center justify-between gap-2 font-medium text-[var(--cw-ink)]">
                  <span>
                    {kbEntryCount > 0
                      ? `${kbEntryCount} ${kbEntryCount === 1 ? "entry" : "entries"} synced`
                      : "None added"}
                  </span>
                  <Link
                    href="/knowledge-base"
                    className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Manage
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--cw-muted)]">Last Updated</dt>
                <dd className="mt-0.5 text-[var(--cw-ink-secondary)]">
                  {updatedAt ? formatDateTime(updatedAt) : "Not recorded yet"}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
              Fallback Message Preview
            </h2>
            <p className="mt-1 text-xs text-[var(--cw-muted)]">
              How your handoff reply appears to customers on WhatsApp.
            </p>
            <div className="mt-4 rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-canvas)] p-4">
              <div
                style={{ backgroundImage: "var(--cw-grad-brand)" }}
                className="ml-auto max-w-[92%] rounded-2xl rounded-tr-xs px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-sm"
              >
                <p className="mb-1 flex items-center gap-1 text-[10px] font-medium text-blue-100">
                  <Bot className="h-3 w-3" aria-hidden="true" />
                  AI Assistant
                </p>
                <p className="whitespace-pre-wrap break-words">
                  {fallbackMessage.trim() ||
                    "No fallback message configured yet."}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
