"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  retryLeadNotificationAction,
  updateLeadStatusAction,
} from "@/app/actions/leads";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState, ErrorBanner } from "@/components/ui/StateBlocks";
import { formatDateTime } from "@/lib/formatters";
import type { DemoLeadRecord, DemoLeadStatus } from "@/types/database";

interface LeadsClientProps {
  authorized: boolean;
  initialLeads: DemoLeadRecord[];
  loadError: string | null;
}

const LEAD_STATUS_OPTIONS: Array<{ value: DemoLeadStatus; label: string }> = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "archived", label: "Archived" },
];

function NotificationBadge({
  status,
}: {
  status: DemoLeadRecord["notification_status"];
}) {
  if (status === "sent") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Email sent
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Email failed
      </span>
    );
  }
  if (status === "not_configured") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
        Email not configured
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
      Pending
    </span>
  );
}

export function LeadsClient({
  authorized,
  initialLeads,
  loadError,
}: LeadsClientProps) {
  const [leads, setLeads] = useState<DemoLeadRecord[]>(initialLeads);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DemoLeadStatus>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const stats = useMemo(() => {
    return {
      total: leads.length,
      fresh: leads.filter((l) => l.lead_status === "new").length,
      delivered: leads.filter((l) => l.notification_status === "sent").length,
      needsRetry: leads.filter((l) => l.notification_status !== "sent").length,
    };
  }, [leads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter !== "all" && lead.lead_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.business_name.toLowerCase().includes(q) ||
        lead.work_email.toLowerCase().includes(q) ||
        lead.business_type.toLowerCase().includes(q) ||
        lead.reference_id.toLowerCase().includes(q) ||
        lead.automation_goal.toLowerCase().includes(q)
      );
    });
  }, [leads, query, statusFilter]);

  if (!authorized) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[var(--cw-ink)]">
          Platform Administrator access required
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--cw-muted)]">
          {loadError ||
            "Demo lead submissions are restricted to explicitly authorized platform administrators."}
        </p>
      </Card>
    );
  }

  if (loadError) {
    return (
      <ErrorBanner title="Unable to load demo leads" message={loadError} />
    );
  }

  function handleStatusChange(leadId: string, nextStatus: DemoLeadStatus) {
    setFeedback(null);
    setBusyId(leadId);
    startTransition(async () => {
      const result = await updateLeadStatusAction({
        leadId,
        leadStatus: nextStatus,
      });
      setBusyId(null);

      if (!result.ok || !result.lead) {
        setFeedback({ type: "error", text: result.message });
        return;
      }

      const updatedLead = result.lead;
      setLeads((prev) =>
        prev.map((item) => (item.id === updatedLead.id ? updatedLead : item)),
      );
      setFeedback({ type: "success", text: result.message });
    });
  }

  function handleRetryEmail(leadId: string) {
    setFeedback(null);
    setBusyId(leadId);
    startTransition(async () => {
      const result = await retryLeadNotificationAction({ leadId });
      setBusyId(null);

      if (result.lead) {
        const updatedLead = result.lead;
        setLeads((prev) =>
          prev.map((item) => (item.id === updatedLead.id ? updatedLead : item)),
        );
      }

      setFeedback({
        type: result.ok ? "success" : "error",
        text: result.message,
      });
    });
  }

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
            Total Leads
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {stats.total}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
            New Unreviewed
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {stats.fresh}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
            Email Alerts Sent
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.delivered}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
            Pending / Failed Alert
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {stats.needsRetry}
          </p>
        </Card>
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cw-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, business, email, or ID..."
            aria-label="Search demo leads"
            className="block w-full rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] py-2 pl-9 pr-3 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", "new", "contacted", "archived"] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  active
                    ? "cw-btn-gradient text-white"
                    : "border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)]"
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title="No demo leads match"
            description="Submitted demo requests from the public Book a Demo form will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((lead) => {
            const isRowBusy = isPending && busyId === lead.id;
            return (
              <Card key={lead.id} className="p-5 sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--cw-ink-secondary)]">
                        {lead.reference_id}
                      </span>
                      <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                        {lead.business_type}
                      </span>
                      <NotificationBadge status={lead.notification_status} />
                      <span className="text-xs text-[var(--cw-muted)]">
                        {formatDateTime(lead.created_at)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-semibold text-[var(--cw-ink)]">
                        {lead.business_name}
                      </h3>
                      <p className="mt-0.5 text-sm text-[var(--cw-ink-secondary)]">
                        Submitted by{" "}
                        <span className="font-medium text-[var(--cw-ink)]">
                          {lead.name}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--cw-ink-secondary)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-[var(--cw-muted)]" aria-hidden="true" />
                        <span>{lead.work_email}</span>
                        <CopyButton value={lead.work_email} label="email" />
                      </span>
                      {lead.whatsapp_number ? (
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <Phone className="h-3.5 w-3.5 text-[var(--cw-muted)]" aria-hidden="true" />
                          <span>{lead.whatsapp_number}</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] p-3.5 text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                        Automation Requirements
                      </p>
                      <p className="whitespace-pre-wrap">{lead.automation_goal}</p>
                    </div>

                    {lead.notification_error &&
                    lead.notification_status !== "sent" ? (
                      <p className="text-xs text-rose-600 dark:text-rose-400">
                        Last email delivery note: {lead.notification_error}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
                    <label className="sr-only" htmlFor={`lead-status-${lead.id}`}>
                      Lead status for {lead.business_name}
                    </label>
                    <select
                      id={`lead-status-${lead.id}`}
                      value={lead.lead_status}
                      disabled={isRowBusy}
                      onChange={(e) =>
                        handleStatusChange(
                          lead.id,
                          e.target.value as DemoLeadStatus,
                        )
                      }
                      className="h-9 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 text-xs font-medium text-[var(--cw-ink)] focus:border-blue-500 focus:outline-none disabled:opacity-60"
                    >
                      {LEAD_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          Status: {opt.label}
                        </option>
                      ))}
                    </select>

                    {lead.notification_status !== "sent" ? (
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => handleRetryEmail(lead.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3 text-xs font-medium text-[var(--cw-ink)] transition-colors hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface)] disabled:opacity-60"
                      >
                        {isRowBusy ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <RefreshCw
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        <span>Retry email alert</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
