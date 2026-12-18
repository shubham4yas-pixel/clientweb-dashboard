"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  Plug,
  Settings,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { IntegrationsPageData } from "@/lib/data/retention-platform";
import { INTEGRATION_PROVIDER_CATALOG } from "@/lib/integrations/registry";
import type {
  IntegrationCategory,
  IntegrationConnectionSummary,
} from "@/lib/integrations/types";

interface IntegrationsClientProps {
  data: IntegrationsPageData;
}

const CATEGORY_LABELS: Record<IntegrationCategory, string> = {
  messaging: "Messaging",
  commerce: "Commerce",
  marketing_automation: "Marketing",
  retention_crm: "Retention CRM",
};

function renderStatusBadge(item: IntegrationConnectionSummary) {
  if (item.status === "connected") {
    return <StatusBadge label="Connected" tone="success" />;
  }
  if (item.implementationStage === "planned_adapter") {
    return <StatusBadge label="Planned · Not Connected" tone="neutral" withIcon={false} />;
  }
  return <StatusBadge label="Not Connected" tone="warning" />;
}

export function IntegrationsClient({ data }: IntegrationsClientProps) {
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | IntegrationCategory
  >("all");

  const connectedItems = useMemo(
    () => data.integrations.filter((item) => item.status === "connected"),
    [data.integrations],
  );

  const filteredCatalog = useMemo(() => {
    if (categoryFilter === "all") return data.integrations;
    return data.integrations.filter((item) => item.category === categoryFilter);
  }, [data.integrations, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Connected Services
            </span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.connectedCount}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Verified live connections for this workspace
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Planned Providers
            </span>
            <Plug
              className="h-4 w-4 text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.plannedCount}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Shopify, Klaviyo, and BiteSpeed adapters
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Credential Protection
            </span>
            <ShieldCheck
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2">
            <StatusBadge label="Server-Only Vault" tone="info" />
          </div>
          <p className="mt-2 text-xs text-[var(--cw-muted)]">
            Zero secrets stored or exposed in browser queries
          </p>
        </Card>
      </div>

      <SectionTabs
        ariaLabel="Integration Centre sections"
        defaultTabId="directory"
        tabs={[
          {
            id: "directory",
            label: "Integration Directory",
            badge: data.integrations.length,
            icon: Plug,
            content: (
              <div className="space-y-4">
                <Card className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[var(--cw-muted)]">
                      Only tested, verified connectors report a Connected state.
                      Planned adapters remain locked until their provider
                      credentials and database tables are deployed.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: "all", label: "All" },
                          { id: "messaging", label: "Messaging" },
                          { id: "commerce", label: "Commerce" },
                          { id: "marketing_automation", label: "Marketing" },
                          { id: "retention_crm", label: "Retention CRM" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCategoryFilter(opt.id)}
                          aria-pressed={categoryFilter === opt.id}
                          className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            categoryFilter === opt.id
                              ? "cw-btn-gradient border-transparent text-white"
                              : "border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </Card>

                <div className="grid gap-5 md:grid-cols-2">
                  {filteredCatalog.map((item) => {
                    const descriptor = INTEGRATION_PROVIDER_CATALOG.find(
                      (d) => d.provider === item.provider,
                    );
                    const isLiveChannel =
                      item.provider === "whatsapp_cloud_api";
                    return (
                      <Card
                        key={item.provider}
                        interactive
                        className="flex flex-col justify-between p-5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                                {CATEGORY_LABELS[item.category]}
                              </span>
                              <h2 className="mt-0.5 text-base font-semibold text-[var(--cw-ink)]">
                                {item.displayName}
                              </h2>
                            </div>
                            {renderStatusBadge(item)}
                          </div>

                          <p className="mt-2.5 text-xs leading-relaxed text-[var(--cw-muted)]">
                            {descriptor?.shortDescription}
                          </p>

                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {Object.entries(item.capabilities).map(([capability, evidence]) => (
                              <span
                                key={capability}
                                className="rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--cw-ink-secondary)]"
                                title={`${capability}: ${evidence}`}
                              >
                                {capability.replace(/([A-Z])/g, " $1")} · {evidence}
                              </span>
                            ))}
                          </div>
                          {descriptor?.capabilityNotes.map((note) => (
                            <p key={note} className="mt-2 text-xs leading-relaxed text-[var(--cw-muted)]">
                              {note}
                            </p>
                          ))}
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--cw-border)] pt-3.5 text-xs">
                          {isLiveChannel ? (
                            <>
                              <span className="truncate font-mono text-[11px] text-[var(--cw-muted)]">
                                {item.externalAccountId
                                  ? `Phone ID: ${item.externalAccountId}`
                                  : "Phone ID not configured"}
                              </span>
                              <Link
                                href="/whatsapp"
                                className="inline-flex shrink-0 items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                              >
                                <span>Manage WhatsApp</span>
                                <ArrowRight
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Link>
                            </>
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-1 text-[var(--cw-muted)]">
                                <Lock
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Phase 2 Adapter</span>
                              </span>
                              <span className="font-medium text-[var(--cw-muted)]">
                                Available after Migration 004
                              </span>
                            </>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ),
          },
          {
            id: "connected",
            label: "Connected Services",
            badge: connectedItems.length,
            icon: Smartphone,
            content: (
              <Card className="p-6">
                <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                  Active Workspace Connections
                </h2>
                <p className="mt-1 text-xs text-[var(--cw-muted)]">
                  Services actively routing traffic or syncing records for this
                  workspace.
                </p>

                {connectedItems.length === 0 ? (
                  <div className="mt-5 rounded-xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/60 p-6 text-center">
                    <p className="text-sm font-medium text-[var(--cw-ink)]">
                      No connected services detected for this workspace
                    </p>
                    <p className="mt-1 text-xs text-[var(--cw-muted)]">
                      Review the WhatsApp setup checklist to verify your Phone
                      Number ID assignment.
                    </p>
                    <Link
                      href="/whatsapp"
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <span>Go to WhatsApp Channel</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)]">
                    {connectedItems.map((item) => (
                      <li
                        key={item.provider}
                        className="flex flex-wrap items-center justify-between gap-4 p-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-[var(--cw-ink)]">
                              {item.displayName}
                            </p>
                            <StatusBadge label="Connected" tone="success" />
                          </div>
                          <p className="font-mono text-xs text-[var(--cw-muted)]">
                            Account / Line ID: {item.externalAccountId}
                          </p>
                        </div>
                        <Link
                          href="/whatsapp"
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)]"
                        >
                          <span>Channel Details</span>
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
          {
            id: "status",
            label: "Connection Status",
            icon: Activity,
            content: (
              <Card className="overflow-hidden">
                <div className="border-b border-[var(--cw-border)] px-5 py-4">
                  <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                    Provider Health &amp; Sync Diagnostics
                  </h2>
                  <p className="text-xs text-[var(--cw-muted)]">
                    Real-time health state, webhook readiness, and failure counts
                    per provider.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/75 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                        <th scope="col" className="px-5 py-3">
                          Provider
                        </th>
                        <th scope="col" className="px-5 py-3">
                          Connection
                        </th>
                        <th scope="col" className="px-5 py-3">
                          Health
                        </th>
                        <th scope="col" className="px-5 py-3">
                          External Account
                        </th>
                        <th scope="col" className="px-5 py-3">
                          Last Error
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cw-border)]">
                      {data.integrations.map((item) => (
                        <tr key={item.provider}>
                          <td className="px-5 py-3.5 font-semibold text-[var(--cw-ink)]">
                            {item.displayName}
                          </td>
                          <td className="px-5 py-3.5">
                            {renderStatusBadge(item)}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge
                              label={
                                item.healthState === "healthy"
                                  ? "Healthy"
                                  : "Not Configured"
                              }
                              tone={
                                item.healthState === "healthy"
                                  ? "success"
                                  : "neutral"
                              }
                              withIcon={false}
                            />
                          </td>
                          <td className="px-5 py-3.5 font-mono text-[var(--cw-ink-secondary)]">
                            {item.externalAccountId ?? "—"}
                          </td>
                          <td className="px-5 py-3.5 text-[var(--cw-muted)]">
                            {item.lastErrorSummary ?? "None"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ),
          },
          {
            id: "settings",
            label: "Integration Settings",
            icon: Settings,
            content: (
              <Card className="p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 dark:text-blue-400">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                        Security &amp; Credential Isolation
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--cw-muted)]">
                        API tokens, OAuth refresh secrets, and webhook signing
                        keys are stored exclusively inside server-only storage (
                        <code className="font-mono">integration_credentials</code>{" "}
                        encrypted with AES-256-GCM) and Cloudflare Worker
                        secrets. Browser queries and client bundles never receive
                        raw credentials.
                      </p>
                    </div>

                    <dl className="divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 text-xs">
                      <div className="flex items-center justify-between gap-2 px-4 py-3">
                        <dt className="text-[var(--cw-muted)]">
                          Your role permission
                        </dt>
                        <dd className="font-semibold text-[var(--cw-ink)]">
                          {data.canManage
                            ? "Owner / Admin (can manage connections once enabled)"
                            : "Staff (read-only integration visibility)"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-4 py-3">
                        <dt className="text-[var(--cw-muted)]">
                          WhatsApp Cloud API configuration
                        </dt>
                        <dd>
                          <Link
                            href="/whatsapp"
                            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            View WhatsApp Channel
                          </Link>
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-4 py-3">
                        <dt className="text-[var(--cw-muted)]">
                          Workspace capabilities &amp; flags
                        </dt>
                        <dd>
                          <Link
                            href="/business-settings"
                            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Open Business Settings
                          </Link>
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
