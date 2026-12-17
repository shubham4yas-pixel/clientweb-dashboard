"use client";

import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
} from "lucide-react";
import {
  DEMO_BUSINESS_TYPES,
  validateDemoRequest,
  type DemoRequestField,
} from "@/lib/demo-request";

interface SubmissionSuccess {
  referenceId: string;
  notificationStatus: string;
  message: string;
  summaryText: string;
}

export function DemoRequestForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [renderedAt, setRenderedAt] = useState<number>(0);

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [automationGoal, setAutomationGoal] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState(""); // Honeypot

  const [touched, setTouched] = useState<Partial<Record<DemoRequestField, boolean>>>({});
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<DemoRequestField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<SubmissionSuccess | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRenderedAt(Date.now());
  }, []);

  function runFieldValidation(
    nextValues?: Partial<Record<DemoRequestField, string>>,
  ) {
    return validateDemoRequest({
      name: nextValues?.name ?? name,
      businessName: nextValues?.businessName ?? businessName,
      workEmail: nextValues?.workEmail ?? workEmail,
      whatsappNumber: nextValues?.whatsappNumber ?? whatsappNumber,
      businessType: nextValues?.businessType ?? businessType,
      automationGoal: nextValues?.automationGoal ?? automationGoal,
    });
  }

  function handleFieldBlur(
    field: DemoRequestField,
    event: FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const res = runFieldValidation({ [field]: event.currentTarget.value });
    const msg = res.fieldErrors[field];

    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (msg) updated[field] = msg;
      else delete updated[field];
      return updated;
    });

    if (msg) {
      setLiveAnnouncement(msg);
    } else {
      setLiveAnnouncement("");
    }
  }

  function handleFieldChange(field: DemoRequestField, value: string) {
    if (field === "name") setName(value);
    else if (field === "businessName") setBusinessName(value);
    else if (field === "workEmail") setWorkEmail(value);
    else if (field === "whatsappNumber") setWhatsappNumber(value);
    else if (field === "businessType") setBusinessType(value);
    else if (field === "automationGoal") setAutomationGoal(value);

    if (touched[field] || fieldErrors[field]) {
      const res = runFieldValidation({ [field]: value });
      const msg = res.fieldErrors[field];
      setFieldErrors((prev) => {
        const updated = { ...prev };
        if (msg) updated[field] = msg;
        else delete updated[field];
        return updated;
      });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setLiveAnnouncement("");

    const allTouched: Record<DemoRequestField, boolean> = {
      name: true,
      businessName: true,
      workEmail: true,
      whatsappNumber: true,
      businessType: true,
      automationGoal: true,
    };
    setTouched(allTouched);

    const validation = runFieldValidation();
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setFormError(
        validation.formError || "Please review the highlighted fields.",
      );

      // Focus first invalid input for accessibility.
      const order: DemoRequestField[] = [
        "name",
        "businessName",
        "workEmail",
        "whatsappNumber",
        "businessType",
        "automationGoal",
      ];
      const firstInvalid = order.find((f) => validation.fieldErrors[f]);
      if (firstInvalid && formRef.current) {
        const target = formRef.current.querySelector<HTMLElement>(
          `[name="${firstInvalid}"]`,
        );
        target?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          businessName,
          workEmail,
          whatsappNumber,
          businessType,
          automationGoal,
          companyWebsite,
          renderedAt,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        referenceId?: string;
        notificationStatus?: string;
        fieldErrors?: Partial<Record<DemoRequestField, string>>;
      } | null;

      if (!response.ok || !data?.ok) {
        if (data?.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        setFormError(
          data?.message ||
            "We could not submit your request right now. Please try again.",
        );
        return;
      }

      const summaryText = [
        `ClientWeb Demo Request (${data.referenceId || "Submitted"})`,
        `Name: ${name.trim()}`,
        `Business: ${businessName.trim()} (${businessType})`,
        `Work Email: ${workEmail.trim()}`,
        whatsappNumber.trim()
          ? `WhatsApp: ${whatsappNumber.trim()}`
          : "WhatsApp: Not provided",
        `Goal: ${automationGoal.trim()}`,
      ].join("\n");

      setSuccess({
        referenceId: data.referenceId || "CW-DEMO",
        notificationStatus: data.notificationStatus || "pending",
        message:
          data.message || "Your demo request has been saved to our system.",
        summaryText,
      });
      setFieldErrors({});
      setFormError(null);
    } catch {
      setFormError(
        "A network error occurred while submitting your request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setName("");
    setBusinessName("");
    setWorkEmail("");
    setWhatsappNumber("");
    setBusinessType("");
    setAutomationGoal("");
    setCompanyWebsite("");
    setTouched({});
    setFieldErrors({});
    setFormError(null);
    setLiveAnnouncement("");
    setSuccess(null);
    setCopied(false);
    setRenderedAt(Date.now());
  }

  async function handleCopySummary() {
    if (!success) return;
    try {
      await navigator.clipboard.writeText(success.summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted browser contexts.
    }
  }

  if (success) {
    return (
      <div
        role="status"
        className="cw-card p-6 sm:p-8"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Request Recorded · {success.referenceId}
            </p>
            <h3 className="text-lg font-semibold text-[var(--cw-ink)]">
              Thanks, your demo details were submitted.
            </h3>
            <p className="text-sm leading-relaxed text-[var(--cw-ink-secondary)]">
              {success.message}
            </p>
          </div>
        </div>

        <pre className="mt-5 overflow-x-auto rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] p-4 font-mono text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
          {success.summaryText}
        </pre>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 text-sm font-medium text-[var(--cw-ink)] transition-colors hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                <span>Copied summary</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy summary</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium text-[var(--cw-muted)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
          >
            Submit another request
          </button>
        </div>
      </div>
    );
  }

  const inputBase =
    "mt-1.5 block w-full rounded-xl border bg-[var(--cw-surface)] px-3.5 py-2.5 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)]/75 transition-colors focus:outline-none";

  function fieldBorder(field: DemoRequestField) {
    return fieldErrors[field]
      ? "border-rose-500 focus:border-rose-500"
      : "border-[var(--cw-border)] focus:border-blue-500";
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="cw-card relative p-6 sm:p-8"
    >
      {/* Single polite live region for blur validation updates */}
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Honeypot trap hidden from visual users and screen readers */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="demo-company-website">Company Website</label>
        <input
          id="demo-company-website"
          name="companyWebsite"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={companyWebsite}
          onChange={(e) => setCompanyWebsite(e.target.value)}
        />
      </div>

      {formError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="demo-name"
            className="block text-xs font-semibold text-[var(--cw-ink-secondary)]"
          >
            Your name <span className="text-rose-500">*</span>
          </label>
          <input
            id="demo-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            placeholder="e.g., Ananya Sharma"
            value={name}
            onChange={(e) => handleFieldChange("name", e.target.value)}
            onBlur={(e) => handleFieldBlur("name", e)}
            aria-invalid={fieldErrors.name ? "true" : "false"}
            aria-describedby={fieldErrors.name ? "demo-name-error" : undefined}
            className={`${inputBase} ${fieldBorder("name")}`}
          />
          {fieldErrors.name ? (
            <p
              id="demo-name-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="demo-business-name"
            className="block text-xs font-semibold text-[var(--cw-ink-secondary)]"
          >
            Business name <span className="text-rose-500">*</span>
          </label>
          <input
            id="demo-business-name"
            name="businessName"
            type="text"
            required
            autoComplete="organization"
            placeholder="e.g., Demo Roasters"
            value={businessName}
            onChange={(e) => handleFieldChange("businessName", e.target.value)}
            onBlur={(e) => handleFieldBlur("businessName", e)}
            aria-invalid={fieldErrors.businessName ? "true" : "false"}
            aria-describedby={
              fieldErrors.businessName ? "demo-business-name-error" : undefined
            }
            className={`${inputBase} ${fieldBorder("businessName")}`}
          />
          {fieldErrors.businessName ? (
            <p
              id="demo-business-name-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.businessName}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="demo-work-email"
            className="block text-xs font-semibold text-[var(--cw-ink-secondary)]"
          >
            Work email <span className="text-rose-500">*</span>
          </label>
          <input
            id="demo-work-email"
            name="workEmail"
            type="email"
            required
            autoComplete="email"
            placeholder="name@company.com"
            value={workEmail}
            onChange={(e) => handleFieldChange("workEmail", e.target.value)}
            onBlur={(e) => handleFieldBlur("workEmail", e)}
            aria-invalid={fieldErrors.workEmail ? "true" : "false"}
            aria-describedby={
              fieldErrors.workEmail ? "demo-work-email-error" : undefined
            }
            className={`${inputBase} ${fieldBorder("workEmail")}`}
          />
          {fieldErrors.workEmail ? (
            <p
              id="demo-work-email-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.workEmail}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="demo-whatsapp"
            className="block text-xs font-semibold text-[var(--cw-ink-secondary)]"
          >
            WhatsApp number{" "}
            <span className="font-normal text-[var(--cw-muted)]">
              (optional)
            </span>
          </label>
          <input
            id="demo-whatsapp"
            name="whatsappNumber"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98XXXXXXXX"
            value={whatsappNumber}
            onChange={(e) =>
              handleFieldChange("whatsappNumber", e.target.value)
            }
            onBlur={(e) => handleFieldBlur("whatsappNumber", e)}
            aria-invalid={fieldErrors.whatsappNumber ? "true" : "false"}
            aria-describedby={
              fieldErrors.whatsappNumber ? "demo-whatsapp-error" : undefined
            }
            className={`${inputBase} ${fieldBorder("whatsappNumber")}`}
          />
          {fieldErrors.whatsappNumber ? (
            <p
              id="demo-whatsapp-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.whatsappNumber}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-4">
        <label
          htmlFor="demo-business-type"
          className="block text-xs font-semibold text-[var(--cw-ink-secondary)]"
        >
          Business type <span className="text-rose-500">*</span>
        </label>
        <select
          id="demo-business-type"
          name="businessType"
          required
          value={businessType}
          onChange={(e) => handleFieldChange("businessType", e.target.value)}
          onBlur={(e) => handleFieldBlur("businessType", e)}
          aria-invalid={fieldErrors.businessType ? "true" : "false"}
          aria-describedby={
            fieldErrors.businessType ? "demo-business-type-error" : undefined
          }
          className={`${inputBase} ${fieldBorder("businessType")}`}
        >
          <option value="">Select your business type</option>
          {DEMO_BUSINESS_TYPES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {fieldErrors.businessType ? (
          <p
            id="demo-business-type-error"
            className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
          >
            {fieldErrors.businessType}
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <label
          htmlFor="demo-automation-goal"
          className="block text-xs font-semibold text-[var(--cw-ink-secondary)]"
        >
          What would you like to automate?{" "}
          <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="demo-automation-goal"
          name="automationGoal"
          rows={4}
          required
          placeholder="Tell us about the customer questions, FAQs, or WhatsApp workflows you want your assistant to handle..."
          value={automationGoal}
          onChange={(e) => handleFieldChange("automationGoal", e.target.value)}
          onBlur={(e) => handleFieldBlur("automationGoal", e)}
          aria-invalid={fieldErrors.automationGoal ? "true" : "false"}
          aria-describedby={
            fieldErrors.automationGoal
              ? "demo-automation-goal-error"
              : undefined
          }
          className={`${inputBase} resize-y ${fieldBorder("automationGoal")}`}
        />
        {fieldErrors.automationGoal ? (
          <p
            id="demo-automation-goal-error"
            className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
          >
            {fieldErrors.automationGoal}
          </p>
        ) : null}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-[var(--cw-muted)]">
          Requests are validated server-side with spam &amp; rate-limit checks.
          View our{" "}
          <Link
            href="/terms"
            className="font-medium text-blue-600 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Terms
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="font-medium text-blue-600 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="cw-btn-gradient inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Sending request...</span>
            </>
          ) : (
            <>
              <span>Request a Demo</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
