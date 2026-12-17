import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/headers";
import { OpportunitiesView } from "@/features/opportunities/opportunities-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Opportunities"
        title="Find your next opportunity"
        description="Campaigns, sponsorships, grants, jobs and creator programmes — posted on Commonplace or curated from trusted sources across the web."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
        <OpportunitiesView />
      </Suspense>
    </div>
  );
}
