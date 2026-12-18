"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Brain,
  Clock,
  DollarSign,
  Lock,
  MessageSquare,
  Repeat,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { ErrorBanner } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { AnalyticsOverviewData } from "@/lib/data/retention-platform";

interface AnalyticsClientProps {
  data: AnalyticsOverviewData;
}

export function AnalyticsClient({ data }: AnalyticsClientProps) {
  if (data.error) {
    return (
      <ErrorBanner title="Unable to load analytics" message={data.error} />
    );
  }

  const maxDailyTotal = Math.max(
    1,
    ...data.dailySeries.map((point) => point.inbound + point.outbound),
  );

  return (
    <div className="space-y-6">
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
            Metrics reflect the safety limit of the newest 50,000 messages
            {typeof data.totalMessageCount === "number"
              ? ` out of ${data.totalMessageCount.toLocaleString("en-US")} total`
              : ""}
            . SQL rollup RPCs in Migration 004 will eliminate this cap in Phase 2.
          </span>
        </div>
      ) : null}

      {/* Top KPI Grid: Customer & Engagement Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Total Customers
            </span>
            <Users
              className="h-4 w-4 text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.totalCustomers.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            {data.active7dCustomers.toLocaleString("en-US")} active in last 7 days
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Message Volume
            </span>
            <MessageSquare
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.totalMessages.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)] tabular-nums">
            {data.inboundMessages.toLocaleString("en-US")} inbound ·{" "}
            {data.outboundMessages.toLocaleString("en-US")} replies
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              Repeat Engagement
            </span>
            <Repeat
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.repeatEngagedCustomers.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Customers with 5+ inbound inquiries
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
              AI Memory Coverage
            </span>
            <Brain
              className="h-4 w-4 text-sky-600 dark:text-sky-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--cw-ink)] tabular-nums">
            {data.memoryCoveragePercent}%
          </p>
          <p className="mt-1 text-xs text-[var(--cw-muted)]">
            Profiles enriched with saved preferences
          </p>
        </Card>
      </div>

      {/* 14-day engagement chart + Retention segments */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cw-border)] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 dark:text-blue-400">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                  14-Day Engagement Activity (UTC)
                </h2>
                <p className="text-xs text-[var(--cw-muted)]">
                  Daily inbound customer messages vs. AI replies
                </p>
              </div>
            </div>
            {data.responseRatePercent !== null ? (
              <StatusBadge
                label={`${data.responseRatePercent}% Reply Ratio`}
                tone="info"
                withIcon={false}
              />
            ) : null}
          </div>

          <div className="mt-5">
            <div className="flex h-44 items-end gap-1.5 sm:gap-2">
              {data.dailySeries.map((point) => {
                const total = point.inbound + point.outbound;
                const heightPct =
                  total > 0 ? Math.max(8, Math.round((total / maxDailyTotal) * 100)) : 2;
                const inboundSharePct =
                  total > 0 ? Math.round((point.inbound / total) * 100) : 0;
                return (
                  <div
                    key={point.dateKey}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                    title={`${point.label}: ${point.inbound} inbound, ${point.outbound} AI replies (${point.activeCustomers} customers)`}
                  >
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="flex w-full max-w-6 flex-col overflow-hidden rounded-t-md bg-[var(--cw-surface-subtle)]"
                      >
                        {total > 0 ? (
                          <>
                            <div
                              style={{
                                height: `${100 - inboundSharePct}%`,
                                backgroundImage: "var(--cw-grad-accent)",
                              }}
                              className="w-full"
                            />
                            <div
                              style={{ height: `${inboundSharePct}%` }}
                              className="w-full bg-emerald-500"
                            />
                          </>
                        ) : null}
                      </div>
                    </div>
                    <span className="truncate text-[10px] text-[var(--cw-muted)] tabular-nums">
                      {point.label.split(" ")[1]}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cw-border)] pt-3 text-xs text-[var(--cw-muted)]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                  Inbound
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    style={{ backgroundImage: "var(--cw-grad-accent)" }}
                    className="h-2.5 w-2.5 rounded-xs"
                  />
                  AI Replies
                </span>
              </div>
              <span>Last 14 UTC days</span>
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--cw-border)] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-amber-600 dark:text-amber-400">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--cw-ink)]">
                  Retention &amp; Cohort Breakdown
                </h2>
                <p className="text-xs text-[var(--cw-muted)]">
                  Derived from live contact recency &amp; memory
                </p>
              </div>
            </div>
            <Link
              href="/customers"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Segments
            </Link>
          </div>

          <ul className="mt-4 space-y-3">
            {data.segments.map((seg) => {
              const pct =
                data.totalCustomers > 0
                  ? Math.round((seg.memberCount / data.totalCustomers) * 100)
                  : 0;
              return (
                <li key={seg.slug} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--cw-ink)]">
                      {seg.name}
                    </span>
                    <span className="text-[var(--cw-muted)] tabular-nums">
                      {seg.memberCount} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--cw-surface-subtle)]">
                    <div
                      style={{
                        width: `${pct}%`,
                        backgroundImage: "var(--cw-grad-accent)",
                      }}
                      className="h-full rounded-full"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {/* Revenue & Commerce Attribution (Strictly Gated) */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-muted)]">
              <DollarSign className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                  Revenue &amp; Commerce Attribution
                </h2>
                <StatusBadge
                  label="Commerce Source Required"
                  tone="neutral"
                  withIcon={false}
                />
              </div>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--cw-muted)]">
                Revenue, average order value, and retention-attributed sales are
                shown only when a verified commerce integration (such as Shopify)
                is connected and syncing real <code className="font-mono">commerce_orders</code>.
                ClientWeb never displays estimated or fabricated revenue figures.
              </p>
            </div>
          </div>

          <Link
            href="/integrations"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
          >
            <Lock className="h-3.5 w-3.5 text-[var(--cw-muted)]" aria-hidden="true" />
            <span>View Integration Directory</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Card>
    </div>
  );
}
