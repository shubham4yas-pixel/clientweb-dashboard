import { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerIntelligenceWorkspace } from "@/components/customers/CustomerIntelligenceWorkspace";
import { CustomersClient } from "@/components/customers/CustomersClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { getCustomersData } from "@/lib/data/dashboard";
import { getCustomerIntelligenceData } from "@/lib/data/retention-platform";

export const metadata: Metadata = {
  title: "Customers",
};

async function CustomersContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const [data, intelData] = await Promise.all([
    getCustomersData(active.clientId),
    getCustomerIntelligenceData(active.clientId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Unified customer profiles, segments, activity timeline, and saved AI memory for your workspace."
      />

      <CustomerIntelligenceWorkspace
        intelligence={intelData.intelligence}
        directorySlot={
          <CustomersClient
            key={active.clientId}
            customers={data.customers}
            memoryOnlyCount={data.memoryOnlyCount}
            isTruncated={data.isTruncated}
            totalMessageCount={data.totalMessageCount}
            error={data.error}
          />
        }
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
