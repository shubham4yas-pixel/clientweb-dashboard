import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  MessageSquare,
  MessageSquareText,
  Send,
  Smartphone,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RelativeTime } from "@/components/ui/TimestampLabels";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getOverviewData } from "@/lib/data/dashboard";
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
  accentClass = "bg-blue-50 text-blue-700 border-blue-100",
}: {
  label: string;
  value: number | null;
  sublabel: string;
  icon: typeof MessageSquare;
  accentClass?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value === null ? "—" : value.toLocaleString("en-US")}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accentClass}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{sublabel}</p>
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={`Real-time operational snapshot for ${businessName}. Metrics are read directly from your workspace records.`}
        actions={
          <>
            <Link
              href="/conversations"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <MessageSquare className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>View Conversations</span>
            </Link>
            <Link
              href="/ai-assistant"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B1528] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172b4d]"
            >
              <Bot className="h-4 w-4 text-blue-300" aria-hidden="true" />
              <span>Configure AI</span>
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
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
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
          label="Total Conversations"
          value={data.totalConversations}
          sublabel={
            data.totalConversations === 0
              ? "No message threads recorded yet"
              : "Distinct WhatsApp conversation threads"
          }
          icon={MessageSquare}
          accentClass="border-blue-100 bg-blue-50 text-blue-700"
        />
        <MetricCard
          label="Total Customers"
          value={data.totalCustomers}
          sublabel={
            data.memoryRecordCount > 0
              ? `${data.memoryRecordCount} with saved customer memory`
              : "Distinct WhatsApp contacts in messages"
          }
          icon={Users}
          accentClass="border-slate-200 bg-slate-100 text-slate-700"
        />
        <MetricCard
          label="Messages Received"
          value={data.messagesReceived}
          sublabel={
            data.messagesReceived === 0
              ? "No inbound customer messages yet"
              : "Inbound customer messages recorded"
          }
          icon={MessageSquareText}
          accentClass="border-emerald-100 bg-emerald-50 text-emerald-700"
        />
        <MetricCard
          label="Messages Sent"
          value={data.messagesSent}
          sublabel={
            data.messagesSent === 0
              ? "No assistant replies recorded yet"
              : "AI assistant replies sent via WhatsApp"
          }
          icon={Send}
          accentClass="border-indigo-100 bg-indigo-50 text-indigo-700"
        />
      </div>

      {/* Status + Recent conversations */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent conversations */}
        <Card className="lg:col-span-7 xl:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Conversations
              </h2>
              <p className="text-xs text-slate-500">
                Latest customer threads ordered by recent activity
              </p>
            </div>
            <Link
              href="/conversations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <span>Open all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {data.recentConversations.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              description="Once customers message your connected WhatsApp Business number, recent transcripts will appear here automatically."
              action={
                <Link
                  href="/whatsapp"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span>Check WhatsApp setup</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentConversations.map((thread) => {
                const displayTitle =
                  thread.customerName || formatWhatsAppNumber(thread.waId);
                return (
                  <li key={thread.waId}>
                    <Link
                      href={`/conversations?wa_id=${encodeURIComponent(thread.waId)}`}
                      className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50/80"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                          {getInitials(displayTitle)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {displayTitle}
                            </p>
                            {thread.customerName ? (
                              <span className="font-mono text-xs text-slate-500">
                                {formatWhatsAppNumber(thread.waId)}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                            {thread.lastRole === "assistant" ? (
                              <span className="font-medium text-blue-700">
                                AI:{" "}
                              </span>
                            ) : null}
                            {thread.lastMessage}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-medium text-slate-500 tabular-nums">
                          <RelativeTime iso={thread.lastMessageAt} />
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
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
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    WhatsApp Connection
                  </h2>
                  <p className="text-xs text-slate-500">Cloud API channel</p>
                </div>
              </div>
              <StatusBadge
                label={phoneNumberId ? "Configured" : "Not Connected"}
                tone={phoneNumberId ? "success" : "warning"}
              />
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Phone Number ID</dt>
                <dd className="truncate font-mono font-medium text-slate-800">
                  {phoneNumberId ?? "Not set"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Business ID</dt>
                <dd className="truncate font-mono text-slate-700">
                  {active.clientId}
                </dd>
              </div>
            </dl>

            <div className="mt-4 pt-1">
              <Link
                href="/whatsapp"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <span>View connection details</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>

          {/* AI assistant status */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    AI Assistant Status
                  </h2>
                  <p className="text-xs text-slate-500">
                    Instructions &amp; guardrails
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

            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Business Type</dt>
                <dd className="truncate font-medium text-slate-800">
                  {settings?.business_type?.trim() || "Not specified"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Instructions</dt>
                <dd className="font-medium text-slate-800">
                  {hasInstructions ? "Configured" : "Not set"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Fallback Message</dt>
                <dd className="font-medium text-slate-800">
                  {settings?.fallback_message?.trim() ? "Configured" : "Not set"}
                </dd>
              </div>
              {settings?.updated_at ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Last Updated</dt>
                  <dd className="text-slate-700">
                    {formatDateTime(settings.updated_at)}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-4 pt-1">
              <Link
                href="/ai-assistant"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <span>Edit assistant settings</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </div>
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
