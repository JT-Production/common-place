import { Suspense } from "react";
import { AdminOpportunitiesHub } from "@/features/admin/admin-opportunity-feed";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Opportunities" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <AdminOpportunitiesHub />
    </Suspense>
  );
}
