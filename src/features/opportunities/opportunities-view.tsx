"use client";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Info, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { OpportunityCard } from "./opportunity-card";
import { useFeedItems } from "./use-feed";
import {
  applyFilters,
  hasSignals,
  personalise,
  signalsFor,
  sortItems,
  type Compensation,
  type FeedFilters,
} from "./feed";
import { NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { opportunityCategories, regionOptions, typeCategory } from "@/config/opportunity-feed";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { useSession } from "@/stores/session-store";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { profileForUser } from "@/lib/people";
import type { OpportunityCategory, OpportunityType, Region } from "@/types";
import { cn } from "@/lib/utils";

type Sort = "for-you" | "latest" | "closing";

export function OpportunitiesView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const track = useOpportunityFeed((s) => s.track);
  const { items } = useFeedItems();

  useEffect(() => {
    if (hydrated) track("visit");
  }, [hydrated, track]);

  const signals = useMemo(() => (user ? signalsFor(user, profileForUser(user)) : null), [user]);
  const personalised = hydrated && hasSignals(signals);
  const requested = params.get("sort") as Sort | null;
  const sort: Sort =
    requested === "for-you" && !personalised ? "latest" : (requested ?? (personalised ? "for-you" : "latest"));

  const filters: FeedFilters = {
    q: params.get("q") ?? "",
    category: params.get("category") as OpportunityCategory | null,
    type: params.get("type") as OpportunityType | null,
    origin: params.get("source") as FeedFilters["origin"],
    region: params.get("where") as Region | null,
    remote: params.get("remote") === "1",
    pay: params.get("pay") as Compensation | null,
    deadline: params.get("deadline") as FeedFilters["deadline"],
    show: params.get("show") === "all" ? "all" : "open",
  };
  const activeFilters = ["category", "type", "source", "where", "remote", "pay", "deadline", "show", "q"].filter((k) =>
    params.get(k),
  ).length;

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const filtered = applyFilters(items, filters);
  const list =
    sort === "for-you" && signals
      ? filtered
          .map((i) => ({ item: i, ...personalise(i, signals) }))
          .sort((a, b) => b.score - a.score || +new Date(b.item.postedAt) - +new Date(a.item.postedAt))
      : sortItems(filtered, sort === "closing" ? "closing" : "latest").map((i) => ({
          item: i,
          reasons: [] as string[],
        }));

  const typesInCategory = (Object.keys(opportunityTypeLabels) as OpportunityType[]).filter(
    (t) => !filters.category || typeCategory[t] === filters.category,
  );

  return (
    <div className="space-y-5">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: new FormData(e.currentTarget).get("q")?.toString().trim() || null });
        }}
        className="relative max-w-2xl"
      >
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          key={filters.q}
          name="q"
          defaultValue={filters.q}
          placeholder="Search by title, organisation, skill, source or place…"
          aria-label="Search opportunities"
          className="h-12 w-full rounded-full border bg-card pr-28 pl-12 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" pill size="sm" className="absolute top-1/2 right-2 h-9 -translate-y-1/2 px-4">
          Search
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Sort"
          value={sort}
          onChange={(v) => set({ sort: v === (personalised ? "for-you" : "latest") ? null : v })}
          options={[
            ...(personalised ? [{ value: "for-you", label: "For you" }] : []),
            { value: "latest", label: "Latest" },
            { value: "closing", label: "Closing soon" },
          ]}
        />
        <Segmented
          label="Source"
          value={filters.origin ?? "all"}
          onChange={(v) => set({ source: v === "all" ? null : v })}
          options={[
            { value: "all", label: "All sources" },
            { value: "commonplace", label: "On Commonplace" },
            { value: "external", label: "External" },
          ]}
        />
      </div>

      <div
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        role="group"
        aria-label="Category"
      >
        <Chip active={!filters.category} onClick={() => set({ category: null, type: null })}>
          All categories
        </Chip>
        {opportunityCategories.map((c) => (
          <Chip
            key={c.id}
            active={filters.category === c.id}
            onClick={() => set({ category: c.id, type: null })}
            title={c.label}
          >
            {c.short}
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b pb-4">
        <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
        <FilterSelect
          label="Opportunity type"
          value={filters.type ?? ""}
          onChange={(v) => set({ type: v || null })}
          options={[
            { value: "", label: "Any type" },
            ...typesInCategory.map((t) => ({ value: t, label: opportunityTypeLabels[t] })),
          ]}
        />
        <FilterSelect
          label="Where you can apply from"
          value={filters.region ?? ""}
          onChange={(v) => set({ where: v || null })}
          options={[
            { value: "", label: "Open to anywhere" },
            ...regionOptions.map((r) => ({ value: r.id, label: `Open to ${r.label}` })),
          ]}
        />
        <FilterSelect
          label="Compensation"
          value={filters.pay ?? ""}
          onChange={(v) => set({ pay: v || null })}
          options={[
            { value: "", label: "Any pay" },
            { value: "paid", label: "Paid or funded" },
            { value: "unpaid", label: "Unpaid / free" },
            { value: "unstated", label: "Pay not stated" },
          ]}
        />
        <FilterSelect
          label="Deadline"
          value={filters.deadline ?? ""}
          onChange={(v) => set({ deadline: v || null })}
          options={[
            { value: "", label: "Any deadline" },
            { value: "7", label: "Closes within 7 days" },
            { value: "30", label: "Closes within 30 days" },
            { value: "rolling", label: "Rolling / no deadline" },
          ]}
        />
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border bg-card px-3 text-sm">
          <input
            type="checkbox"
            checked={filters.remote}
            onChange={(e) => set({ remote: e.target.checked ? "1" : null })}
            className="size-4 accent-[var(--foreground)]"
          />
          Remote only
        </label>
        <FilterSelect
          label="Status"
          value={filters.show}
          onChange={(v) => set({ show: v === "open" ? null : v })}
          options={[
            { value: "open", label: "Open now" },
            { value: "all", label: "Include closed & expired" },
          ]}
        />
      </div>

      {hydrated && !personalised && <PersonaliseHint signedIn={!!user} institutional={!!user && !signals} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground tabular" aria-live="polite">
          {list.length} {list.length === 1 ? "opportunity" : "opportunities"}
          {sort === "for-you" && " · ranked by your interests, skills and location"}
        </p>
        {activeFilters > 0 && (
          <button
            type="button"
            onClick={() => router.replace(pathname, { scroll: false })}
            className="cursor-pointer text-sm font-medium underline-offset-4 hover:underline"
          >
            Clear all filters
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <NoResults
          title="No opportunities match"
          description="Try another category, widen the location or include closed listings."
          action={
            <Button variant="outline" onClick={() => router.replace(pathname)}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map(({ item, reasons }) => (
            <OpportunityCard key={item.id} item={item} reasons={reasons} />
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 rounded-2xl bg-secondary/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>
          <strong className="font-medium text-foreground">External</strong> listings are curated from trusted sources
          and link to the original page. Commonplace doesn&apos;t host, sponsor or endorse them — always apply on the
          official site, and never pay a fee to apply. Duplicates are merged and listings are re-checked regularly.
        </span>
      </p>
    </div>
  );
}

function PersonaliseHint({ signedIn, institutional }: { signedIn: boolean; institutional: boolean }) {
  if (institutional) return null;
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-dashed p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2 text-sm">
        <Sparkles className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-medium">Get a feed picked for you.</span>{" "}
          <span className="text-muted-foreground">
            {signedIn
              ? "Add your interests and skills and we'll rank opportunities that fit you first."
              : "Create a free account and we'll rank opportunities by your interests, skills and location."}
          </span>
        </span>
      </p>
      <Button asChild size="sm" variant="outline" className="shrink-0">
        <Link href={signedIn ? "/profile/edit" : "/sign-up?next=/opportunities"}>
          {signedIn ? "Add interests & skills" : "Create account"}
        </Link>
      </Button>
    </div>
  );
}

function Segmented({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-full border bg-card p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 shrink-0 cursor-pointer rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors",
            value === o.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={cn(
        "h-9 max-w-[12rem] rounded-full border bg-card px-3 text-sm",
        value && value !== "open" && "border-foreground/40 font-medium",
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Chip({
  active,
  onClick,
  children,
  title,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
      className={cn(
        "h-9 shrink-0 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors",
        active ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}
