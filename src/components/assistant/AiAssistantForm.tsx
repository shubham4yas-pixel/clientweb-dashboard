"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  ShieldAlert,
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
      <div className="lg:col-span-8">
        <Card className="p-6">
          {!canEdit ? (
            <div
              role="note"
              className="mb-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
            >
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>
                Your workspace role is read-only. Only business owners or admins
                can modify AI Assistant instructions and settings.
              </span>
            </div>
          ) : null}

          {feedback ? (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`mb-6 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {feedback.type === "error" ? (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              )}
              <span>{feedback.text}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Business Type */}
            <div>
              <label
                htmlFor="business-type"
                className="block text-sm font-medium text-slate-900"
              >
                Business type
              </label>
              <p id="business-type-hint" className="mt-1 text-xs text-slate-500">
                Helps the AI tailor tone, domain terminology, and customer
                expectations (saved to{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  client_settings.business_type
                </code>
                ).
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
                placeholder="e.g., Dental Clinic, E-commerce Store, SaaS Support"
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
              />
              {canEdit ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BUSINESS_TYPE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isPending}
                      onClick={() => setBusinessType(preset)}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                        businessType === preset
                          ? "border-blue-300 bg-blue-50 font-medium text-blue-800"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Business Instructions */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ai-instructions"
                  className="block text-sm font-medium text-slate-900"
                >
                  Business instructions
                </label>
                <span className="text-xs text-slate-400 tabular-nums">
                  {aiInstructions.length.toLocaleString("en-US")} / 10,000
                </span>
              </div>
              <p
                id="ai-instructions-hint"
                className="mt-1 text-xs text-slate-500"
              >
                Core system guidance, business hours, policies, and tone rules
                used by your WhatsApp AI assistant (saved to{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  clients.ai_instructions
                </code>
                ).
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
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
              />
            </div>

            {/* Response Scope */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="response-scope"
                  className="block text-sm font-medium text-slate-900"
                >
                  Response scope
                </label>
                <span className="text-xs text-slate-400 tabular-nums">
                  {responseScope.length.toLocaleString("en-US")} / 2,000
                </span>
              </div>
              <p
                id="response-scope-hint"
                className="mt-1 text-xs text-slate-500"
              >
                Define what topics the assistant is allowed to handle versus
                when it should decline or escalate (saved to{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  client_settings.response_scope
                </code>
                ).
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
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
              />
            </div>

            {/* Fallback Message */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="fallback-message"
                  className="block text-sm font-medium text-slate-900"
                >
                  Fallback message
                </label>
                <span className="text-xs text-slate-400 tabular-nums">
                  {fallbackMessage.length.toLocaleString("en-US")} / 1,500
                </span>
              </div>
              <p
                id="fallback-message-hint"
                className="mt-1 text-xs text-slate-500"
              >
                Message sent when a customer inquiry falls outside the
                assistant&apos;s scope or requires human assistance (saved to{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  client_settings.fallback_message
                </code>
                ).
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
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
              />
            </div>

            {canEdit ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <div className="text-xs text-slate-500">
                  {isDirty
                    ? "You have unsaved changes."
                    : updatedAt
                      ? `Last saved ${formatDateTime(updatedAt)}`
                      : "All changes synced with Supabase"}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!isDirty || isPending}
                    onClick={handleReset}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B1528] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#172b4d] disabled:cursor-not-allowed disabled:opacity-60"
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
        </Card>
      </div>

      {/* Right column: live summary & fallback preview */}
      <div className="space-y-6 lg:col-span-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900">
                Configuration Summary
              </h2>
            </div>
            <StatusBadge
              label={aiInstructions.trim() ? "Configured" : "Incomplete"}
              tone={aiInstructions.trim() ? "success" : "warning"}
            />
          </div>

          <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-xs">
            <div>
              <dt className="text-slate-500">Workspace</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {businessName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Business Type</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {businessType.trim() || "Not specified"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Instructions</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {aiInstructions.trim()
                  ? `${aiInstructions.trim().length.toLocaleString("en-US")} characters configured`
                  : "No instructions added"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Last Updated</dt>
              <dd className="mt-0.5 text-slate-700">
                {updatedAt ? formatDateTime(updatedAt) : "Not recorded yet"}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Fallback Message Preview
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Preview of the WhatsApp message customers receive on escalation.
          </p>
          <div className="mt-4 rounded-xl bg-slate-100 p-4">
            <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-xs bg-[#0B1528] px-3.5 py-2.5 text-xs leading-relaxed text-slate-50 shadow-2xs">
              <p className="mb-1 flex items-center gap-1 text-[10px] font-medium text-blue-200">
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
  );
}
