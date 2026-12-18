import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { AnalyticsClient } from "@/components/analytics/AnalyticsClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getAnalyticsOverviewData } from "@/lib/data/retention-platform";

export const metadata: Metadata = {
  title: "Analytics",
};

async function AnalyticsContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const data = await getAnalyticsOverviewData(active.clientId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reporting"
        description="Customer intelligence, WhatsApp engagement trends, retention cohorts, and commerce readiness."
        actions={
          <Link
            href="/customers"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
          >
            <Users className="h-4 w-4 text-[var(--cw-muted)]" aria-hidden="true" />
            <span>Explore Customers</span>
          </Link>
        }
      />

      <AnalyticsClient data={data} />
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={5} />}>
      <AnalyticsContent />
    </Suspense>
  );
}
