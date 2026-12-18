"use client";

import Link from "next/link";
import {
  ArrowRight,
  Clock,
  History,
  ShieldCheck,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { EmptyState, ErrorBanner } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { RetentionCentreData } from "@/lib/data/retention-platform";

interface RetentionClientProps {
  data: RetentionCentreData;
}

export function RetentionClient({ data }: RetentionClientProps) {
  if (data.error) {
    return (
      <ErrorBanner
        title="Unable to load retention automation status"
        message={data.error}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Audience & engine readiness strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Active Workflows
            </span>
            <Workflow
              className="h-4 w-4 text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.workflows.length}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            {data.engineSchemaReady
              ? "Engine schema active"
              : "Awaiting Migration 004"}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Win-Back Candidates
            </span>
            <Clock
              className="h-4 w-4 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.eligibleInactiveCount.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Contacts inactive &gt; 30 days
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Repeat Engaged
            </span>
            <Sparkles
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.repeatEngagedCount.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Contacts with 5+ inbound messages
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Delivery Channel
            </span>
            <ShieldCheck
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2">
            <StatusBadge
              label={data.whatsappConnected ? "WhatsApp Live" : "Not Connected"}
              tone={data.whatsappConnected ? "success" : "warning"}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--cw-muted)]">
            24h policy &amp; template gated
          </p>
        </Card>
      </div>

      <SectionTabs
        ariaLabel="Retention Automation Centre views"
        defaultTabId="workflows"
        tabs={[
          {
            id: "workflows",
            label: "Automation Workflows",
            badge: data.workflows.length,
            icon: Workflow,
            content: (
              <div className="space-y-5">
                <Card className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--cw-border)] pb-4">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                        Workspace Workflows
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--cw-muted)]">
                        Phase 1 establishes the workflow schema and compliance
                        architecture. Live inbound AI responses remain active on
                        your WhatsApp channel without interruption.
                      </p>
                    </div>
                    <StatusBadge
                      label="Schema Pending Review"
                      tone="info"
                      withIcon={false}
                    />
                  </div>

                  {data.workflows.length === 0 ? (
                    <EmptyState
                      icon={Workflow}
                      title="No custom retention workflows active yet"
                      description="Workflow creation and automated dispatch unlock once Migration 004 (automation_workflows & automation_runs) is reviewed and applied."
                      compact
                    />
                  ) : null}
                </Card>

                <Card className="p-6">
                  <h3 className="text-sm font-semibold text-[var(--cw-ink)]">
                    Supported Retention Blueprints (Phase 2+)
                  </h3>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    Pre-architected workflow blueprints that bind to unified
                    customer events once provider adapters and approved WhatsApp
                    templates are enabled.
                  </p>

                  <div className="mt-4 grid gap-4 md:grid-cols-3">
                    {data.templates.map((tpl) => (
                      <div
                        key={tpl.templateId}
                        className="flex flex-col justify-between rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 p-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-semibold text-[var(--cw-ink)]">
                              {tpl.name}
                            </h4>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--cw-muted)]">
                            {tpl.description}
                          </p>
                        </div>

                        <div className="mt-4 space-y-2 border-t border-[var(--cw-border)] pt-3">
                          <div className="flex flex-wrap gap-1.5">
                            <StatusBadge
                              label={tpl.statusLabel}
                              tone="neutral"
                              withIcon={false}
                            />
                          </div>
                          <p className="text-[11px] text-[var(--cw-muted)]">
                            Trigger:{" "}
                            <code className="font-mono">{tpl.triggerType}</code>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            ),
          },
          {
            id: "triggers",
            label: "Trigger Configuration",
            badge: data.triggers.length,
            icon: Zap,
            content: (
              <Card className="overflow-hidden">
                <div className="border-b border-[var(--cw-border)] px-5 py-4">
                  <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                    Event Trigger Catalog
                  </h2>
                  <p className="text-xs text-[var(--cw-muted)]">
                    Canonical event triggers normalized across WhatsApp, Customer
                    Intelligence segments, and planned commerce providers.
                  </p>
                </div>

                <ul className="divide-y divide-[var(--cw-border)]">
                  {data.triggers.map((trig) => (
                    <li
                      key={trig.type}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[var(--cw-ink)]">
                            {trig.label}
                          </p>
                          <code className="rounded-md border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--cw-ink-secondary)]">
                            {trig.type}
                          </code>
                        </div>
                        <p className="text-xs text-[var(--cw-muted)]">
                          {trig.description}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge
                          label={
                            trig.readyInPhase1
                              ? "Active (AI Assistant)"
                              : "Planned (Phase 2)"
                          }
                          tone={trig.readyInPhase1 ? "success" : "neutral"}
                          withIcon={false}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ),
          },
          {
            id: "history",
            label: "Workflow Execution History",
            badge: data.runs.length,
            icon: History,
            content: (
              <Card className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cw-border)] pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                      Execution History
                    </h2>
                    <p className="text-xs text-[var(--cw-muted)]">
                      Idempotent audit log of every retention workflow run and
                      step transition.
                    </p>
                  </div>
                  <Link
                    href="/conversations"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <span>View Live AI Conversations</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <EmptyState
                  icon={History}
                  title="No retention workflow runs recorded"
                  description="Execution logs will record here with strict idempotency keys once retention workflows are enabled after Migration 004."
                  compact
                />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
