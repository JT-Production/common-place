"use client";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NoResults } from "./states";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
  hideOnMobile?: boolean;
};

/**
 * Reusable table: search, filter chips, sortable columns, pagination.
 * On small screens it renders a stacked card list instead of a wide table.
 */
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  searchKeys,
  filters,
  pageSize = 8,
  mobileTitle,
  empty = "Nothing here yet",
  toolbar,
}: {
  rows: T[];
  columns: Column<T>[];
  searchKeys?: (row: T) => string;
  filters?: { label: string; options: { label: string; value: string }[]; get: (row: T) => string };
  pageSize?: number;
  mobileTitle?: (row: T) => React.ReactNode;
  empty?: string;
  toolbar?: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(1);

  const processed = useMemo(() => {
    let out = rows;
    if (q && searchKeys) out = out.filter((r) => searchKeys(r).toLowerCase().includes(q.toLowerCase()));
    if (filters && filter !== "all") out = out.filter((r) => filters.get(r) === filter);
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sortValue)
        out = [...out].sort((a, b) => {
          const av = col.sortValue!(a),
            bv = col.sortValue!(b);
          return (av > bv ? 1 : av < bv ? -1 : 0) * (sort.dir === "asc" ? 1 : -1);
        });
    }
    return out;
  }, [rows, q, filter, sort, columns, searchKeys, filters]);

  const pageCount = Math.max(1, Math.ceil(processed.length / pageSize));
  const current = Math.min(page, pageCount);
  const visible = processed.slice((current - 1) * pageSize, current * pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {searchKeys && (
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search…"
              className="h-10 pl-9"
              aria-label="Search table"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {filters && (
            <div
              className="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-secondary p-1"
              role="tablist"
              aria-label={filters.label}
            >
              {[{ label: "All", value: "all" }, ...filters.options].map((o) => (
                <button
                  key={o.value}
                  role="tab"
                  aria-selected={filter === o.value}
                  onClick={() => {
                    setFilter(o.value);
                    setPage(1);
                  }}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                    filter === o.value ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {toolbar}
        </div>
      </div>

      {visible.length === 0 ? (
        <NoResults title={empty} description={q ? `No matches for "${q}".` : undefined} className="py-10" />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      className={cn("px-4 py-3 font-medium", c.className)}
                      aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                    >
                      {c.sortValue ? (
                        <button
                          className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                          onClick={() =>
                            setSort((s) => ({ key: c.key, dir: s?.key === c.key && s.dir === "desc" ? "asc" : "desc" }))
                          }
                        >
                          {c.header}
                          {sort?.key === c.key ? (
                            sort.dir === "asc" ? (
                              <ArrowUp className="size-3" />
                            ) : (
                              <ArrowDown className="size-3" />
                            )
                          ) : (
                            <ChevronsUpDown className="size-3 opacity-50" />
                          )}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-secondary/50">
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-3 align-middle", c.className)}>
                        {c.cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden">
            {visible.map((r) => (
              <li key={r.id} className="rounded-2xl border bg-card p-4">
                {mobileTitle && <div className="mb-3">{mobileTitle(r)}</div>}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {columns
                    .filter((c) => !c.hideOnMobile)
                    .map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="text-xs text-muted-foreground">{c.header}</dt>
                        <dd className="truncate">{c.cell(r)}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}

      {pageCount > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
          <p className="text-muted-foreground">
            Page {current} of {pageCount} · {processed.length} results
          </p>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={current === pageCount}
              onClick={() => setPage(current + 1)}
              aria-label="Next page"
            >
              <ChevronRight />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
