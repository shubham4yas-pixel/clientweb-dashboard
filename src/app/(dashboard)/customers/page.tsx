import { Suspense } from "react";
import type { Metadata } from "next";
import { CustomersClient } from "@/components/customers/CustomersClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getCustomersData } from "@/lib/data/dashboard";

export const metadata: Metadata = {
  title: "Customers",
};

async function CustomersContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const data = await getCustomersData(active.clientId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Distinct WhatsApp contacts from your business message records, enriched with saved memory and preferences."
      />

      <CustomersClient
        key={active.clientId}
        customers={data.customers}
        memoryOnlyCount={data.memoryOnlyCount}
        isTruncated={data.isTruncated}
        totalMessageCount={data.totalMessageCount}
        error={data.error}
      />
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} rows={6} />}>
      <CustomersContent />
    </Suspense>
  );
}
