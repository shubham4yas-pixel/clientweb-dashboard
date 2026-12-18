import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { EngagementClient } from "@/components/engagement/EngagementClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getEngagementHubData } from "@/lib/data/retention-platform";

export const metadata: Metadata = {
  title: "Engagement",
};

async function EngagementContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const data = await getEngagementHubData(active.clientId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Engagement"
        description="Unified customer communication history across WhatsApp conversations and upcoming retention channels."
        actions={
          <Link
            href="/conversations"
            className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium"
          >
            <MessageSquare className="h-4 w-4 text-blue-100" aria-hidden="true" />
            <span>Open WhatsApp Inbox</span>
          </Link>
        }
      />

      <EngagementClient data={data} />
    </div>
  );
}

export default function EngagementPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={5} />}>
      <EngagementContent />
    </Suspense>
  );
}
