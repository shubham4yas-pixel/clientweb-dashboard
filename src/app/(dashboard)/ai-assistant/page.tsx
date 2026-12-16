import { Suspense } from "react";
import type { Metadata } from "next";
import { AiAssistantForm } from "@/components/assistant/AiAssistantForm";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { ErrorBanner, PageHeader } from "@/components/ui/StateBlocks";
import { canManageBusinessSettings, getWorkspaceContext } from "@/lib/auth/workspace";
import { getClientSettingsData } from "@/lib/data/dashboard";

export const metadata: Metadata = {
  title: "AI Assistant",
};

async function AiAssistantContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const { settings, error } = await getClientSettingsData(active.clientId);
  const canEdit = canManageBusinessSettings(active.role);
  const businessName =
    active.client?.business_name?.trim() || active.clientId;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="Configure your assistant's instructions, business category, response boundaries, and fallback handoff message."
      />

      {error ? (
        <ErrorBanner
          title="Could not load client_settings"
          message={error}
        />
      ) : null}

      <AiAssistantForm
        clientId={active.clientId}
        businessName={businessName}
        canEdit={canEdit}
        initialAiInstructions={active.client?.ai_instructions ?? ""}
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
