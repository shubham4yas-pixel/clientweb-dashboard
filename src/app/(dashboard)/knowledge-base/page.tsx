import { Suspense } from "react";
import type { Metadata } from "next";
import { KnowledgeBaseClient } from "@/components/knowledge-base/KnowledgeBaseClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  canManageBusinessSettings,
  getWorkspaceContext,
} from "@/lib/auth/workspace";
import { getAiAssistantConfigData } from "@/lib/data/dashboard";
import { parseAiInstructionsWithKnowledgeBase } from "@/lib/knowledge-base";

export const metadata: Metadata = {
  title: "Knowledge Base",
};

async function KnowledgeBaseContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const businessName =
    active.client?.business_name?.trim() || active.clientId;
  const canEdit = canManageBusinessSettings(active.role);
  const { aiInstructions, error } = await getAiAssistantConfigData(
    active.clientId,
  );
  const parsed = parseAiInstructionsWithKnowledgeBase(aiInstructions);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base"
        description="Maintain your business FAQs, operating details, and offerings used by your WhatsApp AI assistant."
        badge={<StatusBadge label="Live Sync" tone="success" />}
      />

      <KnowledgeBaseClient
        key={active.clientId}
        clientId={active.clientId}
        businessName={businessName}
        canEdit={canEdit}
        initialKnowledgeBase={parsed.knowledgeBase}
        coreInstructionsLength={parsed.coreInstructions.length}
        loadError={error}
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
