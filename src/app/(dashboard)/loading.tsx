import { PageSkeleton } from "@/components/ui/Skeletons";

export default function DashboardLoading() {
  return <PageSkeleton cards={4} rows={5} />;
}
