import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/headers";
import { DiscoverView } from "@/features/discover/discover-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Discover" };

export default function DiscoverPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Discover"
        title="Find people, work and opportunities"
        description="Search by category, skill, location or interest."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
        <DiscoverView />
      </Suspense>
    </div>
  );
}
