import { RaiseCard } from "./raise-card";
import type { RaiseWithCreator } from "@/services/types";
import { Skeleton } from "@/components/ui/skeleton";

export function RaiseGrid({ raises }: { raises: RaiseWithCreator[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {raises.map((r, i) => (
        <RaiseCard key={r.id} raise={r} priority={i < 3} />
      ))}
    </div>
  );
}

export function RaiseGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading Raises">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-3xl border bg-card p-2">
          <Skeleton className="aspect-[4/3] rounded-[18px]" />
          <div className="space-y-3 p-2.5 pt-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-1.5 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
