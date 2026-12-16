import { Suspense } from "react";
import type { Metadata } from "next";
import { BusinessSettingsForm } from "@/components/settings/BusinessSettingsForm";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { ErrorBanner, PageHeader } from "@/components/ui/StateBlocks";
import { canManageBusinessSettings, getWorkspaceContext } from "@/lib/auth/workspace";
import { getBusinessMembersData, getClientSettingsData } from "@/lib/data/dashboard";

export const metadata: Metadata = {
  title: "Business Settings",
};

async function BusinessSettingsContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const [settingsResult, membersResult] = await Promise.all([
    getClientSettingsData(active.clientId),
    getBusinessMembersData(active.clientId),
  ]);

  const canEdit = canManageBusinessSettings(active.role);
  const initialBusinessName =
    active.client?.business_name?.trim() || active.clientId;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Settings"
        description="Manage your active business identity, inspect workspace feature flags, and view authorized memberships."
      />

      {settingsResult.error ? (
        <ErrorBanner
          title="Could not load business settings"
          message={settingsResult.error}
        />
      ) : null}

      <BusinessSettingsForm
        clientId={active.clientId}
        initialBusinessName={initialBusinessName}
        whatsappPhoneNumberId={
          active.client?.whatsapp_phone_number_id ?? null
        }
        createdAt={active.client?.created_at ?? null}
        canEdit={canEdit}
        currentUserId={workspace.user.id}
        settings={settingsResult.settings}
        members={membersResult.members}
        membersError={membersResult.error}
      />
    </div>
  );
}

export default function BusinessSettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} rows={4} />}>
      <BusinessSettingsContent />
    </Suspense>
  );
}
