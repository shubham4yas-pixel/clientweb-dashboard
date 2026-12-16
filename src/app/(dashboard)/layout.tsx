import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ShellSkeleton } from "@/components/ui/Skeletons";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { isAuthorizedPlatformLeadAdmin } from "@/lib/server/platform-admin";

async function AuthenticatedShellLoader({ children }: { children: ReactNode }) {
  const workspace = await getWorkspaceContext();
  const canViewPlatformLeads = isAuthorizedPlatformLeadAdmin(workspace.user.id);
  return (
    <DashboardShell
      workspace={workspace}
      canViewPlatformLeads={canViewPlatformLeads}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthenticatedShellLoader>{children}</AuthenticatedShellLoader>
    </Suspense>
  );
}
