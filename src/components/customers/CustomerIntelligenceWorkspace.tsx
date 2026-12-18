"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Brain,
  Clock,
  Fingerprint,
  Layers,
  MessageSquare,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { EmptyState } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RelativeTime } from "@/components/ui/TimestampLabels";
import type { HydratedCustomerIntelligence } from "@/lib/customer-intelligence/hydrator";
import {
  formatDateTime,
  formatWhatsAppNumber,
  getInitials,
} from "@/lib/formatters";

interface CustomerIntelligenceWorkspaceProps {
  intelligence: HydratedCustomerIntelligence;
  directorySlot: ReactNode;
}

export function CustomerIntelligenceWorkspace({
  intelligence,
  directorySlot,
}: CustomerIntelligenceWorkspaceProps) {
  const [selectedSegmentSlug, setSelectedSegmentSlug] = useState<string>(
    intelligence.segments[0]?.slug ?? "active_7d",
  );
  const [eventFilter, setEventFilter] = useState<
    "all" | "message.inbound" | "message.outbound" | "memory.updated"
  >("all");

  const activeSegment = useMemo(
    () =>
      intelligence.segments.find((s) => s.slug === selectedSegmentSlug) ??
      intelligence.segments[0] ??
      null,
    [intelligence.segments, selectedSegmentSlug],
  );

  const segmentMembers = useMemo(() => {
    if (!activeSegment) return [];
    return intelligence.profiles.filter((profile) =>
      profile.segments.some((tag) => tag.slug === activeSegment.slug),
    );
  }, [intelligence.profiles, activeSegment]);

  const filteredEvents = useMemo(() => {
    if (eventFilter === "all") return intelligence.recentEvents;
    return intelligence.recentEvents.filter((ev) => ev.eventType === eventFilter);
  }, [intelligence.recentEvents, eventFilter]);

  const identityCounts = useMemo(() => {
    let totalIdentities = 0;
    let concisePrefCount = 0;
    let detailedPrefCount = 0;
    for (const p of intelligence.profiles) {
      totalIdentities += p.identities.length;
      if (p.engagement.responsePreference === "concise") concisePrefCount += 1;
      if (p.engagement.responsePreference === "detailed") detailedPrefCount += 1;
    }
    return {
      totalProfiles: intelligence.profiles.length,
      totalIdentities,
      concisePrefCount,
      detailedPrefCount,
    };
  }, [intelligence.profiles]);

  return (
    <SectionTabs
      ariaLabel="Customer intelligence views"
      defaultTabId="profiles"
      tabs={[
        {
          id: "profiles",
          label: "Customer Profiles",
          badge: intelligence.profiles.length,
          icon: Users,
          content: directorySlot,
        },
        {
          id: "segments",
          label: "Segments",
          badge: intelligence.segments.length,
          icon: Layers,
          content: (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                {intelligence.segments.map((seg) => {
                  const isSelected = activeSegment?.slug === seg.slug;
                  return (
                    <button
                      key={seg.slug}
                      type="button"
                      onClick={() => setSelectedSegmentSlug(seg.slug)}
                      aria-pressed={isSelected}
                      className={`w-full rounded-2xl border p-4 text-left transition-all duration-150 ${
                        isSelected
                          ? "border-blue-500/60 bg-blue-50/70 shadow-sm dark:border-blue-400/50 dark:bg-blue-500/12"
                          : "border-[var(--cw-border)] bg-[var(--cw-surface)] hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)]/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--cw-ink)]">
                            {seg.name}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--cw-muted)]">
                            {seg.description}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--cw-ink)] tabular-nums">
                          {seg.memberCount}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <Card className="overflow-hidden lg:col-span-7">
                <div className="border-b border-[var(--cw-border)] px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                        {activeSegment?.name ?? "Segment Members"}
                      </h2>
                      <p className="text-xs text-[var(--cw-muted)]">
                        {activeSegment?.description}
                      </p>
                    </div>
                    <StatusBadge
                      label={`${segmentMembers.length} matched`}
                      tone={segmentMembers.length > 0 ? "info" : "neutral"}
                      withIcon={false}
                    />
                  </div>
                </div>

                {segmentMembers.length === 0 ? (
                  <EmptyState
                    icon={Layers}
                    title="No customers match this segment yet"
                    description="Segments update automatically from real WhatsApp conversations and saved customer memory."
                    compact
                  />
                ) : (
                  <ul className="divide-y divide-[var(--cw-border)]">
                    {segmentMembers.slice(0, 25).map((member) => {
                      const label =
                        member.contact.displayName ||
                        (member.contact.whatsappWaId
                          ? formatWhatsAppNumber(member.contact.whatsappWaId)
                          : member.profileId);
                      return (
                        <li
                          key={member.profileId}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[var(--cw-surface-subtle)]/60"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              style={{
                                backgroundImage: "var(--cw-grad-hero-wash)",
                              }}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--cw-border)] text-xs font-semibold text-blue-700 dark:text-blue-300"
                            >
                              {getInitials(label)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                                {label}
                              </p>
                              <p className="truncate text-xs text-[var(--cw-muted)] tabular-nums">
                                {member.engagement.inboundCount} inbound ·{" "}
                                {member.engagement.outboundCount} AI replies ·{" "}
                                {member.engagement.recencyDays !== null
                                  ? `${member.engagement.recencyDays}d ago`
                                  : "Memory only"}
                              </p>
                            </div>
                          </div>
                          {member.contact.whatsappWaId ? (
                            <Link
                              href={`/conversations?wa_id=${encodeURIComponent(member.contact.whatsappWaId)}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface)] px-2.5 py-1 text-xs font-medium text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                            >
                              <span>Thread</span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Link>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>
          ),
        },
        {
          id: "timeline",
          label: "Activity Timeline",
          badge: intelligence.recentEvents.length,
          icon: Activity,
          content: (
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-[var(--cw-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                    Unified Customer Activity Timeline
                  </h2>
                  <p className="text-xs text-[var(--cw-muted)]">
                    Chronological interaction stream across inbound messages, AI
                    replies, and saved customer memory updates.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All Events" },
                      { id: "message.inbound", label: "Inbound" },
                      { id: "message.outbound", label: "AI Replies" },
                      { id: "memory.updated", label: "Memory" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEventFilter(opt.id)}
                      aria-pressed={eventFilter === opt.id}
                      className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        eventFilter === opt.id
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
                  icon={Clock}
                  title="No customer activity events yet"
                  description="Customer messages and memory updates will appear here in chronological order."
                  compact
                />
              ) : (
                <ul className="divide-y divide-[var(--cw-border)]">
                  {filteredEvents.map((ev) => {
                    const matchedProfile = intelligence.profiles.find(
                      (p) => p.profileId === ev.customerProfileId,
                    );
                    const waId = matchedProfile?.contact.whatsappWaId ?? null;
                    const actorLabel =
                      matchedProfile?.contact.displayName ||
                      (waId ? formatWhatsAppNumber(waId) : "Customer");
                    return (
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
                              {actorLabel}
                            </span>
                            <span className="text-xs text-[var(--cw-muted)]">
                              · {ev.title}
                            </span>
                          </div>
                          {ev.description ? (
                            <p className="line-clamp-2 text-xs text-[var(--cw-ink-secondary)]">
                              {ev.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-3 text-xs text-[var(--cw-muted)]">
                          <span title={formatDateTime(ev.occurredAt)}>
                            <RelativeTime iso={ev.occurredAt} />
                          </span>
                          {waId ? (
                            <Link
                              href={`/conversations?wa_id=${encodeURIComponent(waId)}`}
                              className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                            >
                              <MessageSquare
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>View</span>
                            </Link>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ),
        },
        {
          id: "intelligence",
          label: "Customer Intelligence",
          icon: Brain,
          content: (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                      Unified Profiles
                    </span>
                    <Users
                      className="h-4 w-4 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
                    {identityCounts.totalProfiles.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    Includes {intelligence.memoryOnlyCount} memory-only records
                  </p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                      Linked Identifiers
                    </span>
                    <Fingerprint
                      className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
                    {identityCounts.totalIdentities.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    Normalized WhatsApp IDs &amp; E.164 phones
                  </p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                      Active (7 Days)
                    </span>
                    <Sparkles
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
                    {intelligence.active7dCount.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    {intelligence.repeatEngagedCount} repeat engaged (5+ inbound)
                  </p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                      Inactive (&gt;30 Days)
                    </span>
                    <Clock
                      className="h-4 w-4 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
                    {intelligence.inactive30dCount.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 text-xs text-[var(--cw-muted)]">
                    Retention win-back candidates
                  </p>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                    Cross-Channel Identity Deduplication
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--cw-muted)]">
                    Customer profiles use deterministic per-tenant identity keys (
                    <code className="font-mono">whatsapp_wa_id</code>,{" "}
                    <code className="font-mono">phone_e164</code>,{" "}
                    <code className="font-mono">email</code>, and provider IDs) so
                    the same customer interacting across WhatsApp, Shopify, or
                    Klaviyo resolves to a single profile without cross-tenant mixing.
                  </p>

                  <dl className="mt-4 divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 text-xs">
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <dt className="text-[var(--cw-muted)]">
                        Concise reply preference
                      </dt>
                      <dd className="font-semibold text-[var(--cw-ink)] tabular-nums">
                        {identityCounts.concisePrefCount} customers
                      </dd>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <dt className="text-[var(--cw-muted)]">
                        Detailed reply preference
                      </dt>
                      <dd className="font-semibold text-[var(--cw-ink)] tabular-nums">
                        {identityCounts.detailedPrefCount} customers
                      </dd>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <dt className="text-[var(--cw-muted)]">
                        Tenant isolation boundary
                      </dt>
                      <dd className="font-medium text-emerald-700 dark:text-emerald-300">
                        Strict client_id + RLS
                      </dd>
                    </div>
                  </dl>
                </Card>

                <Card className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-muted)]">
                          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                            Purchase History &amp; Order Signals
                          </h2>
                          <p className="text-xs text-[var(--cw-muted)]">
                            Commerce integration required
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        label="No Commerce Connected"
                        tone="neutral"
                        withIcon={false}
                      />
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-[var(--cw-muted)]">
                      Order counts, lifetime value, and abandoned checkout events
                      populate automatically once a verified commerce integration
                      (such as Shopify) is connected in the Integration Centre. No
                      estimated or placeholder purchase data is displayed.
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[var(--cw-border)] pt-3.5">
                    <Link
                      href="/integrations"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                    >
                      <span>Open Integration Centre</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
