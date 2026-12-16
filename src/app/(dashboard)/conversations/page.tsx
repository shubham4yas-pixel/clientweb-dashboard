import { Suspense } from "react";
import type { Metadata } from "next";
import { ConversationsClient } from "@/components/conversations/ConversationsClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getConversationsData } from "@/lib/data/dashboard";

export const metadata: Metadata = {
  title: "Conversations",
};

async function ConversationsContent({
  searchParams,
}: {
  searchParams: Promise<{ wa_id?: string }>;
}) {
  const [workspace, params] = await Promise.all([
    getWorkspaceContext(),
    searchParams,
  ]);
  const active = workspace.activeMembership;
  if (!active) return null;

  const data = await getConversationsData(active.clientId);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Conversations"
        description="Inspect customer WhatsApp threads and AI assistant responses scoped to your active business."
        badge={<StatusBadge label="Read-only v1" tone="info" />}
      />

      <ConversationsClient
        key={active.clientId}
        threads={data.threads}
        initialSelectedWaId={params.wa_id ?? null}
        isTruncated={data.isTruncated}
        totalMessageCount={data.totalMessageCount}
        error={data.error}
      />
    </div>
  );
}

export default function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ wa_id?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={0} rows={7} />}>
      <ConversationsContent searchParams={searchParams} />
    </Suspense>
  );
}
