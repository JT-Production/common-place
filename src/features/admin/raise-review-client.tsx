"use client";
import { useQuery } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase/client";
import { fetchRaiseAudit, fetchRaiseById } from "@/lib/backend/raises";
import { EmptyState } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/skeleton";
import { RaiseReviewView } from "./raise-review-view";

/** Browser-side loader for the Raise review screen (used when the server saw no session cookie). */
export function RaiseReviewClient({ id }: { id: string }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ["admin-raise-review", id],
    queryFn: async () => {
      const sb = getSupabase();
      if (!sb) return null;
      const raise = await fetchRaiseById(sb, id);
      return raise
        ? { raise, audit: await fetchRaiseAudit(sb, raise.id), today: new Date().toISOString().slice(0, 10) }
        : null;
    },
  });
  if (isPending)
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  if (isError || !data) return <EmptyState title="Raise not found" description="It may have been deleted." />;
  return <RaiseReviewView raise={data.raise} audit={data.audit} related={[]} today={data.today} />;
}
