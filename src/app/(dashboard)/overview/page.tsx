import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  MessageSquare,
  MessageSquareText,
  Plug,
  Send,
  Smartphone,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RelativeTime } from "@/components/ui/TimestampLabels";
import {
  canManageBusinessSettings,
  getWorkspaceContext,
} from "@/lib/auth/workspace";
import { getOverviewData } from "@/lib/data/dashboard";
import { getWorkspaceIntegrationStates } from "@/lib/integrations/registry";
import {
  formatDateTime,
  formatWhatsAppNumber,
  getInitials,
} from "@/lib/formatters";

export const metadata: Metadata = {
  title: "Overview",
};

function MetricCard({
  label,
  value,
  sublabel,
  icon: Icon,
  iconClass,
  accentStrip = false,
}: {
  label: string;
  value: number | null;
  sublabel: string;
  icon: typeof MessageSquare;
  iconClass: string;
  accentStrip?: boolean;
}) {
  return (
    <Card interactive className="relative overflow-hidden p-5">
      {accentStrip ? (
        <div
          aria-hidden="true"
          style={{ backgroundImage: "var(--cw-grad-accent)" }}
          className="absolute inset-x-0 top-0 h-1"
        />
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
            {label}
          </p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.025em] text-[var(--cw-ink)] tabular-nums">
            {value === null ? "—" : value.toLocaleString("en-US")}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconClass}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 text-xs text-[var(--cw-muted)]">{sublabel}</p>
    </Card>
  );
}

async function OverviewContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;

  if (!active) {
    return null;
  }

  const client = active.client;
  const data = await getOverviewData(active.clientId);
  const canEdit = canManageBusinessSettings(active.role);

  const phoneNumberId = client?.whatsapp_phone_number_id?.trim() || null;
  const hasInstructions = Boolean(client?.hasAiInstructions);
  const settings = data.clientSettings;
  const configuredFields = [
    hasInstructions,
    Boolean(settings?.business_type?.trim()),
    Boolean(settings?.response_scope?.trim()),
    Boolean(settings?.fallback_message?.trim()),
  ].filter(Boolean).length;

  const businessName = client?.business_name?.trim() || active.clientId;
  const inboundCount = data.messagesReceived ?? 0;
  const outboundCount = data.messagesSent ?? 0;
  const totalExchanged = inboundCount + outboundCount;
  const inboundPct =
    totalExchanged > 0 ? Math.round((inboundCount / totalExchanged) * 100) : 0;
  const integrations = getWorkspaceIntegrationStates(active.clientId, client);
  const connectedIntegrationsCount = integrations.filter(
    (item) => item.status === "connected",
  ).length;
  const memoryCoveragePct =
    data.totalCustomers && data.totalCustomers > 0
      ? Math.min(
          100,
          Math.round((data.memoryRecordCount / data.totalCustomers) * 100),
        )
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={`Live WhatsApp conversation activity and assistant readiness for ${businessName}.`}
        actions={
          <>
            <Link
              href="/conversations"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
            >
              <MessageSquare
                className="h-4 w-4 text-[var(--cw-muted)]"
                aria-hidden="true"
              />
              <span>View Conversations</span>
            </Link>
            <Link
              href="/ai-assistant"
              className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium"
            >
              <Bot className="h-4 w-4 text-blue-100" aria-hidden="true" />
              <span>{canEdit ? "Configure AI" : "View AI Settings"}</span>
            </Link>
          </>
        }
      />

      {data.error ? (
        <ErrorBanner
          title="Could not load workspace metrics"
          message={data.error}
        />
      ) : null}

      {data.isTruncated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-200"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
            aria-hidden="true"
          />
          <span>
            Showing distinct conversations, customers, and recent threads from
            the safety cap of the newest records
            {typeof data.totalMessageCount === "number"
              ? ` (${data.totalMessageCount.toLocaleString("en-US")} total messages stored)`
              : ""}
            . Distinct totals may be incomplete.
          </span>
        </div>
      ) : null}

      {/* Core metrics grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          accentStrip
          label="Total Conversations"
          value={data.totalConversations}
          sublabel={
            data.totalConversations === 0
              ? "No customer threads yet"
              : "Active WhatsApp customer threads"
          }
          icon={MessageSquare}
          iconClass="border-blue-200/80 bg-blue-50 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300"
        />
        <MetricCard
          label="Total Customers"
          value={data.totalCustomers}
          sublabel={
            data.memoryRecordCount > 0
              ? `${data.memoryRecordCount} with saved customer memory`
              : "Unique contacts reached on WhatsApp"
          }
          icon={Users}
          iconClass="border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300"
        />
        <MetricCard
          label="Messages Received"
          value={data.messagesReceived}
          sublabel={
            data.messagesReceived === 0
              ? "No customer messages yet"
              : "Inbound customer messages"
          }
          icon={MessageSquareText}
          iconClass="border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300"
        />
        <MetricCard
          label="Messages Sent"
          value={data.messagesSent}
          sublabel={
            data.messagesSent === 0
              ? "No assistant replies yet"
              : "Automated AI assistant replies"
          }
          icon={Send}
          iconClass="border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-300"
        />
      </div>

      {/* Real message ratio bar when activity exists */}
      {totalExchanged > 0 ? (
        <Card className="p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--cw-ink)]">
              Message Activity Balance
            </span>
            <span className="text-[var(--cw-muted)] tabular-nums">
              {inboundCount.toLocaleString("en-US")} inbound ({inboundPct}%) ·{" "}
              {outboundCount.toLocaleString("en-US")} AI replies (
              {100 - inboundPct}%)
            </span>
          </div>
          <div
            aria-hidden="true"
            className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[var(--cw-surface-subtle)]"
          >
            <div
              style={{ width: `${inboundPct}%` }}
              className="h-full bg-emerald-500 transition-all duration-300"
            />
            <div
              style={{
                width: `${100 - inboundPct}%`,
                backgroundImage: "var(--cw-grad-accent)",
              }}
              className="h-full transition-all duration-300"
            />
          </div>
        </Card>
      ) : null}

      {/* Status + Recent conversations */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent conversations */}
        <Card className="overflow-hidden lg:col-span-7 xl:col-span-8">
          <div className="flex items-center justify-between border-b border-[var(--cw-border)] px-5 py-4">
            <div>
              <h2 className="text-base font-semibold tracking-[-0.01em] text-[var(--cw-ink)]">
                Recent Conversations
              </h2>
              <p className="text-xs text-[var(--cw-muted)]">
                Latest customer threads ordered by recent activity
              </p>
            </div>
            <Link
              href="/conversations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <span>Open inbox</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {data.recentConversations.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              description="Once customers message your connected WhatsApp Business number, recent transcripts appear here automatically."
              action={
                <Link
                  href="/whatsapp"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                >
                  <span>Check WhatsApp setup</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--cw-border)]">
              {data.recentConversations.map((thread) => {
                const displayTitle =
                  thread.customerName || formatWhatsAppNumber(thread.waId);
                return (
                  <li key={thread.waId}>
                    <Link
                      href={`/conversations?wa_id=${encodeURIComponent(thread.waId)}`}
                      className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--cw-surface-subtle)]/75"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-xs font-semibold text-blue-700 dark:text-blue-300"
                        >
                          {getInitials(displayTitle)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                              {displayTitle}
                            </p>
                            {thread.customerName ? (
                              <span className="font-mono text-xs text-[var(--cw-muted)]">
                                {formatWhatsAppNumber(thread.waId)}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--cw-ink-secondary)]">
                            {thread.lastRole === "assistant" ? (
                              <span className="font-semibold text-blue-600 dark:text-blue-400">
                                AI:{" "}
                              </span>
                            ) : null}
                            {thread.lastMessage}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-medium text-[var(--cw-muted)] tabular-nums">
                          <RelativeTime iso={thread.lastMessageAt} />
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--cw-muted)] tabular-nums">
                          {thread.messageCount}{" "}
                          {thread.messageCount === 1 ? "msg" : "msgs"}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* System Status column */}
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          {/* WhatsApp connection status */}
          <Card interactive className="relative overflow-hidden p-5">
            <div
              aria-hidden="true"
              style={{ backgroundImage: "var(--cw-grad-channel)" }}
              className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-60"
            />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                    WhatsApp Channel
                  </h2>
                  <p className="text-xs text-[var(--cw-muted)]">
                    Messaging status
                  </p>
                </div>
              </div>
              <StatusBadge
                label={phoneNumberId ? "Connected" : "Not Connected"}
                tone={phoneNumberId ? "success" : "warning"}
              />
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-[var(--cw-border)] pt-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Phone Number ID</dt>
                <dd className="truncate font-mono font-medium text-[var(--cw-ink)]">
                  {phoneNumberId ?? "Not set"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Workspace ID</dt>
                <dd className="truncate font-mono text-[var(--cw-ink-secondary)]">
                  {active.clientId}
                </dd>
              </div>
            </dl>

            <div className="mt-4 pt-1">
              <Link
                href="/whatsapp"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                <span>View channel details</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>

          {/* AI assistant status */}
          <Card interactive className="relative overflow-hidden p-5">
            <div
              aria-hidden="true"
              style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
              className="pointer-events-none absolute inset-x-0 top-0 h-16"
            />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  style={{ backgroundImage: "var(--cw-grad-accent)" }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                    AI Assistant Status
                  </h2>
                  <p className="text-xs text-[var(--cw-muted)]">
                    Guidance &amp; escalation
                  </p>
                </div>
              </div>
              <StatusBadge
                label={
                  hasInstructions
                    ? "Active"
                    : configuredFields > 0
                      ? "Partial"
                      : "Needs Setup"
                }
                tone={
                  hasInstructions
                    ? "success"
                    : configuredFields > 0
                      ? "info"
                      : "warning"
                }
              />
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-[var(--cw-border)] pt-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Business Category</dt>
                <dd className="truncate font-medium text-[var(--cw-ink)]">
                  {settings?.business_type?.trim() || "Not specified"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Instructions</dt>
                <dd className="font-medium text-[var(--cw-ink)]">
                  {hasInstructions ? "Configured" : "Not set"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Fallback Handoff</dt>
                <dd className="font-medium text-[var(--cw-ink)]">
                  {settings?.fallback_message?.trim() ? "Configured" : "Not set"}
                </dd>
              </div>
              {settings?.updated_at ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--cw-muted)]">Last Updated</dt>
                  <dd className="text-[var(--cw-ink-secondary)]">
                    {formatDateTime(settings.updated_at)}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-4 pt-1">
              <Link
                href="/ai-assistant"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                <span>
                  {canEdit
                    ? "Manage assistant settings"
                    : "View assistant settings"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Connected Integrations & Customer Intelligence summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cw-border)] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 dark:text-blue-400">
                <Plug className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                  Connected Integrations
                </h2>
                <p className="text-xs text-[var(--cw-muted)]">
                  {connectedIntegrationsCount} of {integrations.length} directory
                  integrations connected
                </p>
              </div>
            </div>
            <Link
              href="/integrations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <span>Integration Centre</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <ul className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
            {integrations.map((item) => {
              const isConnected = item.status === "connected";
              return (
                <li
                  key={item.provider}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--cw-ink)]">
                      {item.displayName}
                    </p>
                    <p className="truncate text-[11px] text-[var(--cw-muted)]">
                      {isConnected && item.externalAccountId
                        ? `ID: ${item.externalAccountId}`
                        : item.implementationStage === "planned_adapter"
                          ? "Planned adapter"
                          : "Awaiting setup"}
                    </p>
                  </div>
                  <StatusBadge
                    label={
                      isConnected
                        ? "Connected"
                        : item.implementationStage === "planned_adapter"
                          ? "Planned"
                          : "Not Connected"
                    }
                    tone={isConnected ? "success" : "neutral"}
                    withIcon={false}
                  />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--cw-border)] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                    Customer Intelligence Summary
                  </h2>
                  <p className="text-xs text-[var(--cw-muted)]">
                    Memory enrichment &amp; retention signals
                  </p>
                </div>
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Memory Profiles Saved</dt>
                <dd className="font-semibold text-[var(--cw-ink)] tabular-nums">
                  {data.memoryRecordCount.toLocaleString("en-US")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Profile Coverage</dt>
                <dd className="font-semibold text-[var(--cw-ink)] tabular-nums">
                  {memoryCoveragePct}%
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--cw-muted)]">Commerce Revenue Sync</dt>
                <dd className="text-[var(--cw-muted)]">
                  No commerce provider connected
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--cw-border)] pt-3.5">
            <Link
              href="/customers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <span>Customer Intelligence</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <span>View Analytics</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={5} />}>
      <OverviewContent />
    </Suspense>
  );
}
