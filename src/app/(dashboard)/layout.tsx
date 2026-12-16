import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ShellSkeleton } from "@/components/ui/Skeletons";
import { getWorkspaceContext } from "@/lib/auth/workspace";

async function AuthenticatedShellLoader({ children }: { children: ReactNode }) {
  const workspace = await getWorkspaceContext();
  return <DashboardShell workspace={workspace}>{children}</DashboardShell>;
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
