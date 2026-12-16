import { Suspense } from "react";
import type { Metadata } from "next";
import { KnowledgeBaseClient } from "@/components/knowledge-base/KnowledgeBaseClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWorkspaceContext } from "@/lib/auth/workspace";

export const metadata: Metadata = {
  title: "Knowledge Base",
};

async function KnowledgeBaseContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const businessName =
    active.client?.business_name?.trim() || active.clientId;
  const hasAiInstructions = Boolean(active.client?.ai_instructions?.trim());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base"
        description="Structured foundation for FAQs, website sources, PDF documents, and product/service records."
        badge={<StatusBadge label="v1 Preview" tone="warning" />}
      />

      <KnowledgeBaseClient
        businessName={businessName}
        hasAiInstructions={hasAiInstructions}
      />
    </div>
  );
}

export default function KnowledgeBasePage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={4} />}>
      <KnowledgeBaseContent />
    </Suspense>
  );
}
