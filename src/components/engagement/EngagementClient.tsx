"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Lock,
  Megaphone,
  MessageSquare,
  MessageSquareText,
  Send,
  Smartphone,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { EmptyState, ErrorBanner } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RelativeTime } from "@/components/ui/TimestampLabels";
import type { EngagementHubData } from "@/lib/data/retention-platform";
import { formatDateTime } from "@/lib/formatters";

interface EngagementClientProps {
  data: EngagementHubData;
}

export function EngagementClient({ data }: EngagementClientProps) {
  const [channelFilter, setChannelFilter] = useState<
    "all" | "message.inbound" | "message.outbound" | "memory.updated"
  >("all");

  const filteredEvents = useMemo(() => {
    if (channelFilter === "all") return data.recentEvents;
    return data.recentEvents.filter((e) => e.eventType === channelFilter);
  }, [data.recentEvents, channelFilter]);

  if (data.error) {
    return (
      <ErrorBanner title="Unable to load engagement data" message={data.error} />
    );
  }

  return (
    <div className="space-y-6">
      {/* Channel & conversation metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              WhatsApp Conversations
            </span>
            <MessageSquare
              className="h-4 w-4 text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.totalThreads.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Active customer threads
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Inbound Messages
            </span>
            <MessageSquareText
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.inboundMessages.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Customer inquiries received
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              AI Assistant Replies
            </span>
            <Send
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.outboundMessages.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Automated replies delivered
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              WhatsApp Line Status
            </span>
            <Smartphone
              className="h-4 w-4 text-[var(--cw-muted)]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2">
            <StatusBadge
              label={data.whatsappConnected ? "Connected" : "Not Connected"}
              tone={data.whatsappConnected ? "success" : "warning"}
            />
          </div>
          <p className="mt-2 truncate font-mono text-[11px] text-[var(--cw-muted)]">
            {data.whatsappPhoneNumberId ?? "No Phone Number ID"}
          </p>
        </Card>
      </div>

      <SectionTabs
        ariaLabel="Engagement views"
        defaultTabId="history"
        tabs={[
          {
            id: "history",
            label: "Communication History",
            badge: data.recentEvents.length,
            icon: Activity,
            content: (
              <Card className="overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-[var(--cw-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                      Communication History
                    </h2>
                    <p className="text-xs text-[var(--cw-muted)]">
                      Recent inbound messages, automated AI replies, and memory
                      events across your workspace.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "message.inbound", label: "Inbound" },
                        { id: "message.outbound", label: "Outbound" },
                        { id: "memory.updated", label: "Memory" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setChannelFilter(opt.id)}
                        aria-pressed={channelFilter === opt.id}
                        className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          channelFilter === opt.id
                            ? "cw-btn-gradient border-transparent text-white"
                            : "border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredEvents.length === 0 ? (
                  <EmptyState
                    icon={MessageSquare}
                    title="No communication history yet"
                    description="Inbound and outbound customer messages appear here once your WhatsApp line receives traffic."
                    action={
                      <Link
                        href="/whatsapp"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)]"
                      >
                        <span>Review WhatsApp Setup</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-[var(--cw-border)]">
                    {filteredEvents.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              label={
                                ev.eventType === "message.inbound"
                                  ? "Inbound"
                                  : ev.eventType === "message.outbound"
                                    ? "AI Reply"
                                    : "Memory"
                              }
                              tone={
                                ev.eventType === "message.inbound"
                                  ? "success"
                                  : ev.eventType === "message.outbound"
                                    ? "info"
                                    : "neutral"
                              }
                              withIcon={false}
                            />
                            <span className="text-xs font-semibold text-[var(--cw-ink)]">
                              {ev.title}
                            </span>
                            <span className="rounded-md border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--cw-muted)]">
                              {ev.channel}
                            </span>
                          </div>
                          {ev.description ? (
                            <p className="line-clamp-2 text-xs text-[var(--cw-ink-secondary)]">
                              {ev.description}
                            </p>
                          ) : null}
                        </div>
                        <span
                          title={formatDateTime(ev.occurredAt)}
                          className="shrink-0 text-xs text-[var(--cw-muted)]"
                        >
                          <RelativeTime iso={ev.occurredAt} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
          {
            id: "campaigns",
            label: "Campaigns",
            icon: Megaphone,
            content: (
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-muted)]">
                      <Lock className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                        Outbound Retention Campaigns
                      </h2>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--cw-muted)]">
                        Broadcast and scheduled retention campaigns require
                        Migration 004 (<code className="font-mono">automation_workflows</code> /{" "}
                        <code className="font-mono">customer_segments</code>), Meta-approved
                        WhatsApp message templates, and explicit opt-in tracking.
                        Campaign dispatch is intentionally disabled in Phase 1 so
                        no unapproved messages can be triggered.
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    label="Not Yet Implemented"
                    tone="neutral"
                    withIcon={false}
                  />
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                      Live Today
                    </h3>
                    <p className="mt-1.5 text-sm font-medium text-[var(--cw-ink)]">
                      1:1 WhatsApp AI Support &amp; Conversation Inbox
                    </p>
                    <p className="mt-1 text-xs text-[var(--cw-muted)]">
                      Inbound customer conversations are answered in real time via
                      your Cloudflare Worker and logged in Conversations.
                    </p>
                    <Link
                      href="/conversations"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <span>Open Conversations Inbox</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                      Phase 2 Prerequisites
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-[var(--cw-ink-secondary)]">
                      <li>• Apply Migration 004 retention &amp; segment tables</li>
                      <li>• Sync Meta-approved WhatsApp Business templates</li>
                      <li>• Enable customer opt-in &amp; quiet-hour enforcement</li>
                    </ul>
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
