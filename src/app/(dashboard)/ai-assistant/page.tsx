import { Suspense } from "react";
import type { Metadata } from "next";
import { AiAssistantForm } from "@/components/assistant/AiAssistantForm";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { ErrorBanner, PageHeader } from "@/components/ui/StateBlocks";
import {
  canManageBusinessSettings,
  getWorkspaceContext,
} from "@/lib/auth/workspace";
import { getAiAssistantConfigData } from "@/lib/data/dashboard";
import {
  countKnowledgeBaseEntries,
  parseAiInstructionsWithKnowledgeBase,
} from "@/lib/knowledge-base";

export const metadata: Metadata = {
  title: "AI Assistant",
};

async function AiAssistantContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const { aiInstructions, settings, error } = await getAiAssistantConfigData(
    active.clientId,
  );
  const canEdit = canManageBusinessSettings(active.role);
  const businessName =
    active.client?.business_name?.trim() || active.clientId;
  const parsedInstructions = parseAiInstructionsWithKnowledgeBase(aiInstructions);
  const kbEntryCount = countKnowledgeBaseEntries(
    parsedInstructions.knowledgeBase,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="Shape your assistant's tone, business knowledge, conversation scope, and human handoff response."
      />

      {error ? (
        <ErrorBanner
          title="Could not load AI Assistant settings"
          message={error}
        />
      ) : null}

      <AiAssistantForm
        key={active.clientId}
        clientId={active.clientId}
        businessName={businessName}
        canEdit={canEdit}
        initialAiInstructions={parsedInstructions.coreInstructions}
        kbSectionLength={parsedInstructions.kbSectionLength}
        kbEntryCount={kbEntryCount}
        initialBusinessType={settings?.business_type ?? ""}
        initialResponseScope={settings?.response_scope ?? ""}
        initialFallbackMessage={settings?.fallback_message ?? ""}
        lastUpdatedAt={settings?.updated_at ?? null}
      />
    </div>
  );
}

export default function AiAssistantPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} rows={6} />}>
      <AiAssistantContent />
    </Suspense>
  );
}
