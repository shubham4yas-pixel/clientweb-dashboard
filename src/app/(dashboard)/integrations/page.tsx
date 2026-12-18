import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import { IntegrationsClient } from "@/components/integrations/IntegrationsClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import {
  canManageBusinessSettings,
  getWorkspaceContext,
} from "@/lib/auth/workspace";
import { getIntegrationsPageData } from "@/lib/data/retention-platform";

export const metadata: Metadata = {
  title: "Integrations",
};

async function IntegrationsContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const canManage = canManageBusinessSettings(active.role);
  const data = await getIntegrationsPageData(active.clientId, canManage);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integration Centre"
        description="Connect commerce, marketing, and messaging platforms to unify customer retention data."
        actions={
          <Link
            href="/whatsapp"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
          >
            <Smartphone
              className="h-4 w-4 text-[var(--cw-muted)]"
              aria-hidden="true"
            />
            <span>WhatsApp Channel</span>
          </Link>
        }
      />

      <IntegrationsClient data={data} />
    </div>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={3} rows={5} />}>
      <IntegrationsContent />
    </Suspense>
  );
}
