import { Suspense } from "react";
import type { Metadata } from "next";
import { LeadsClient } from "@/components/leads/LeadsClient";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { getLeadsData } from "@/lib/data/leads";

export const metadata: Metadata = {
  title: "Leads",
};

async function LeadsContent() {
  const data = await getLeadsData();

  return (
    <LeadsClient
      authorized={data.authorized}
      initialLeads={data.leads}
      loadError={data.error}
    />
  );
}

export default function LeadsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Demo Leads"
        description="Track inbound demo requests submitted from the public ClientWeb website and email alert delivery status."
      />

      <Suspense fallback={<PageSkeleton />}>
        <LeadsContent />
      </Suspense>
    </div>
  );
}
