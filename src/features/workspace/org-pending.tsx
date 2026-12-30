"use client";
import { ErrorState } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/skeleton";

/** Loading / error state while the workspace loads the organisation. */
export function OrgPending({ error }: { error?: Error | null }) {
  if (error) return <ErrorState title="Couldn't load your workspace" description={error.message} />;
  return <Skeleton className="h-96 w-full rounded-3xl" />;
}
