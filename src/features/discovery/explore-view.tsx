"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import Link from "next/link";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { raisesService } from "@/services/raises.service";
import type { RaiseSort } from "@/services/types";
import { RaiseGrid, RaiseGridSkeleton } from "@/components/shared/raise-grid";
import { ErrorState, NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { categories } from "@/mocks/categories";
import { Icon } from "@/components/shared/icon";
import { cn } from "@/lib/utils";

const sorts: { value: RaiseSort; label: string }[] = [
  { value: "trending", label: "Trending" },
  { value: "newest", label: "Newest" },
  { value: "close-to-goal", label: "Close to goal" },
  { value: "ending-soon", label: "Ending soon" },
  { value: "most-funded", label: "Most funded" },
];

/**
 * Discovery grid. All filter state lives in the URL (?q=&category=&sort=&status=&page=)
 * so results are shareable and survive refresh. Data comes through TanStack Query.
 */
export function ExploreView({ lockedCategory }: { lockedCategory?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = params.get("q") ?? "";
  const category = lockedCategory ?? params.get("category") ?? "";
  const sort = (params.get("sort") as RaiseSort) || "trending";
  const status = (params.get("status") as "active" | "completed" | "all") || "active";
  const page = Number(params.get("page") ?? 1);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("page" in patch)) next.delete("page");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["raises", { q, category, sort, status, page }],
    queryFn: () => raisesService.list({ q, category: category || undefined, sort, status, page, pageSize: 9 }),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      {!lockedCategory && (
        <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <button onClick={() => set({ category: null })} className={chip(!category)}>
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => set({ category: c.slug })}
              className={chip(category === c.slug)}
              aria-pressed={category === c.slug}
            >
              <Icon name={c.icon} className="size-3.5" /> {c.name}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-5 overflow-x-auto text-sm" role="tablist" aria-label="Sort">
          {sorts.map((s) => (
            <button
              key={s.value}
              role="tab"
              aria-selected={sort === s.value}
              onClick={() => set({ sort: s.value })}
              className={cn(
                "relative cursor-pointer pb-2 font-medium whitespace-nowrap transition-colors",
                sort === s.value
                  ? "text-foreground after:absolute after:inset-x-0 after:-bottom-[17px] after:h-0.5 after:bg-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
          <label htmlFor="status" className="sr-only">
            Status
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) => set({ status: e.target.value === "active" ? null : e.target.value })}
            className="h-9 cursor-pointer rounded-full border bg-card px-3 text-sm outline-none"
          >
            <option value="active">Live Raises</option>
            <option value="completed">Funded</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>

      <div className="mt-6" aria-live="polite">
        {isLoading ? (
          <RaiseGridSkeleton />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : !data || data.items.length === 0 ? (
          <NoResults
            title={q ? `No Raises match "${q}"` : "No Raises here yet"}
            description="Try a different search, category or status."
            action={
              <>
                <Button variant="outline" onClick={() => router.replace(pathname)}>
                  Clear filters
                </Button>
                <Button asChild variant="lime">
                  <Link href="/create-raise">Start one</Link>
                </Button>
              </>
            }
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {data.total} {data.total === 1 ? "Raise" : "Raises"}
              {q && (
                <>
                  {" "}
                  for <span className="font-medium text-foreground">“{q}”</span>
                </>
              )}
            </p>
            <div className={cn("transition-opacity", isFetching && "opacity-60")}>
              <RaiseGrid raises={data.items} />
            </div>
            {data.pageCount > 1 && (
              <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page <= 1}
                  onClick={() => set({ page: String(page - 1) })}
                  aria-label="Previous page"
                >
                  <ChevronLeft />
                </Button>
                {Array.from({ length: data.pageCount }, (_, i) => i + 1).map((p) => (
                  <Button
                    key={p}
                    size="icon-sm"
                    variant={p === page ? "default" : "ghost"}
                    onClick={() => set({ page: String(p) })}
                    aria-current={p === page ? "page" : undefined}
                  >
                    {p}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page >= data.pageCount}
                  onClick={() => set({ page: String(page + 1) })}
                  aria-label="Next page"
                >
                  <ChevronRight />
                </Button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const chip = (active: boolean) =>
  cn(
    "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
    active ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
  );
