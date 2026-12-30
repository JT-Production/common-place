"use client";
import Link from "next/link";
import { EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OpportunityDetail } from "./opportunity-detail";
import { useDbOpportunity } from "./use-db-opportunities";
import { useHydrated } from "@/hooks/use-hydrated";

/**
 * Real mode: an opportunity the public can't see (draft / unpublished), read with the visitor's session so the
 * organisation that owns it — or an admin — gets a preview. Everyone else gets "not found".
 */
export function DbOpportunityPreview({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const { data: o, isLoading, error } = useDbOpportunity(slug, hydrated);
  if (!hydrated || isLoading)
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 rounded-[28px]" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    );
  if (error || !o || !o.org)
    return (
      <div className="mx-auto max-w-md space-y-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Opportunity not found</h1>
        <p className="text-sm text-muted-foreground">It may have closed, been removed, or the link is wrong.</p>
        <Button asChild variant="outline">
          <Link href="/opportunities">Browse opportunities</Link>
        </Button>
      </div>
    );
  const label =
    o.status === "draft"
      ? "Draft — only your organisation can see this."
      : o.status === "unpublished"
        ? `Unpublished by Commonplace${o.unpublishedReason ? `: ${o.unpublishedReason}` : ""}. Only you can see this.`
        : null;
  return (
    <OpportunityDetail
      o={o}
      org={o.org}
      more={[]}
      notice={
        label && (
          <p className="flex items-center gap-2 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
            <EyeOff className="size-4 shrink-0" /> {label}
            <Link href="/workspace/opportunities" className="ml-auto shrink-0 font-medium underline">
              Manage
            </Link>
          </p>
        )
      }
    />
  );
}
