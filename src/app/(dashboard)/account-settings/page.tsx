import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountSettingsClient } from "@/components/settings/AccountSettingsClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getWorkspaceContext } from "@/lib/auth/workspace";

export const metadata: Metadata = {
  title: "Account Settings",
};

async function AccountSettingsContent() {
  const workspace = await getWorkspaceContext();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Settings"
        description="Manage your profile details, theme preference, password security, and business workspaces."
      />

      <AccountSettingsClient
        user={workspace.user}
        memberships={workspace.memberships}
        activeClientId={workspace.activeMembership?.clientId ?? null}
      />
    </div>
  );
}

export default function AccountSettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} rows={4} />}>
      <AccountSettingsContent />
    </Suspense>
  );
}
