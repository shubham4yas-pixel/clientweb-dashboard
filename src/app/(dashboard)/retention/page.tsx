import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bot } from "lucide-react";
import { RetentionClient } from "@/components/retention/RetentionClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getRetentionCentreData } from "@/lib/data/retention-platform";

export const metadata: Metadata = {
  title: "Retention",
};

async function RetentionContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const data = await getRetentionCentreData(active.clientId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retention Automation Centre"
        description="Configure event-driven retention workflows, trigger definitions, and review execution history."
        actions={
          <Link
            href="/ai-assistant"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
          >
            <Bot className="h-4 w-4 text-[var(--cw-muted)]" aria-hidden="true" />
            <span>AI Assistant Settings</span>
          </Link>
        }
      />

      <RetentionClient data={data} />
    </div>
  );
}

export default function RetentionPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={5} />}>
      <RetentionContent />
    </Suspense>
  );
}
