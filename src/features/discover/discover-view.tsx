"use client";
import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { CreatorCard } from "@/features/creators/creator-card";
import { PostCard } from "@/features/social/post-card";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import { OrgCard } from "@/features/opportunities/org-card";
import { RaiseCard } from "@/components/shared/raise-card";
import { NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { usePeople } from "@/features/social/use-people";
import { useAllPosts } from "@/features/social/use-posts";
import { publicOpportunities, opportunityTypeLabels } from "@/mocks/opportunities";
import { institutions, orgKindLabels } from "@/mocks/institutions";
import { BACKEND } from "@/config/backend";
import { usePublicOpportunities, usePublicOrgs } from "@/features/opportunities/use-db-opportunities";
import { usePublicRaises } from "@/features/raises/use-raises";
import { categories, getCategory } from "@/mocks/categories";
import { cn } from "@/lib/utils";

const tabs = [
  ["people", "People"],
  ["posts", "Posts"],
  ["raises", "Raises"],
  ["opportunities", "Opportunities"],
  ["organisations", "Organisations"],
] as const;
type Tab = (typeof tabs)[number][0];

const country = (loc: string) => loc.split(",").pop()!.trim();
const has = (needle: string, ...fields: (string | undefined)[]) =>
  fields.some((f) => f?.toLowerCase().includes(needle));

/** Discovery across people, posts, Raises, opportunities and organisations (PD §4). URL-driven filters. */
export function DiscoverView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = ((params.get("tab") as Tab) || "people") satisfies Tab;
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const category = params.get("category") ?? "";
  const skill = params.get("skill") ?? "";
  const place = params.get("country") ?? "";
  const { people: creators } = usePeople();
  const { raises: allRaises } = usePublicRaises();
  const { posts } = useAllPosts();
  // Real mode: organisations and their opportunities come from Supabase, not the demo world.
  const dbOpps = usePublicOpportunities();
  const dbOrgs = usePublicOrgs(tab === "organisations");
  const allSkills = useMemo(() => Array.from(new Set(creators.flatMap((c) => c.skills ?? []))).sort(), [creators]);
  const allCountries = useMemo(
    () => Array.from(new Set(creators.map((c) => country(c.location)).filter(Boolean))).sort(),
    [creators],
  );

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const results = useMemo(() => {
    const people = creators.filter(
      (c) =>
        (!q || has(q, c.name, c.username, c.headline, c.bio, c.location, ...(c.skills ?? []))) &&
        (!category || c.categories.includes(category)) &&
        (!skill || c.skills?.includes(skill)) &&
        (!place || country(c.location) === place),
    );
    const postList = posts.filter(
      (p) => (!q || has(q, p.body, ...p.tags)) && (!category || p.categorySlug === category),
    );
    const raiseList = allRaises
      .filter((r) => r.status === "active" || r.status === "completed")
      .filter(
        (r) =>
          (!q || has(q, r.title, r.excerpt, r.location, r.creator.name, ...r.tags)) &&
          (!category || r.categorySlug === category),
      );
    const allOpps = BACKEND ? (dbOpps.data ?? []).filter((o) => o.status === "open") : publicOpportunities;
    const opps = allOpps.filter(
      (o) =>
        (!q || has(q, o.title, o.summary, opportunityTypeLabels[o.type], ...(o.skills ?? []))) &&
        (!category || o.categorySlugs.includes(category)),
    );
    const orgs = (BACKEND ? (dbOrgs.data ?? []) : institutions).filter(
      (o) =>
        o.verification === "verified" &&
        (!q || has(q, o.name, o.tagline, o.industry, o.location, orgKindLabels[o.kind])),
    );
    return { people, posts: postList, raises: raiseList, opportunities: opps, organisations: orgs };
  }, [q, category, skill, place, creators, posts, allRaises, dbOpps.data, dbOrgs.data]);
  const openByOrg = (id: string) =>
    BACKEND ? (dbOpps.data ?? []).filter((o) => o.orgId === id && o.status === "open").length : undefined;

  const filtersActive = !!(q || category || skill || place);

  return (
    <div className="space-y-5">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const v = new FormData(e.currentTarget).get("q")?.toString() ?? "";
          set({ q: v.trim() || null });
        }}
        className="relative max-w-2xl"
      >
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          key={q}
          name="q"
          defaultValue={params.get("q") ?? ""}
          placeholder="Search people, skills, posts, Raises, opportunities…"
          aria-label="Search Commonplace"
          className="h-12 w-full rounded-full border bg-card pr-28 pl-12 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" pill size="sm" className="absolute top-1/2 right-2 h-9 -translate-y-1/2 px-4">
          Search
        </Button>
      </form>

      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Discover" className="inline-flex gap-1 rounded-full bg-secondary p-1">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => set({ tab: id === "people" ? null : id, skill: null, country: null })}
              className={cn(
                "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                tab === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label} <span className="ml-0.5 text-xs text-muted-foreground tabular">{results[id].length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tab !== "organisations" && (
          <select
            value={category}
            onChange={(e) => set({ category: e.target.value || null })}
            aria-label="Category"
            className="h-9 rounded-full border bg-card px-3 text-sm"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        {tab === "people" && (
          <>
            <select
              value={skill}
              onChange={(e) => set({ skill: e.target.value || null })}
              aria-label="Skill"
              className="h-9 rounded-full border bg-card px-3 text-sm"
            >
              <option value="">Any skill</option>
              {allSkills.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              value={place}
              onChange={(e) => set({ country: e.target.value || null })}
              aria-label="Location"
              className="h-9 rounded-full border bg-card px-3 text-sm"
            >
              <option value="">Anywhere</option>
              {allCountries.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </>
        )}
        {filtersActive && (
          <Button
            variant="ghost"
            size="sm"
            pill
            onClick={() => router.replace(tab === "people" ? pathname : `${pathname}?tab=${tab}`)}
          >
            <X /> Clear
          </Button>
        )}
        {category && (
          <span className="text-xs text-muted-foreground">
            in <span className="font-medium text-foreground">{getCategory(category)?.name}</span>
          </span>
        )}
      </div>

      <div aria-live="polite">
        {results[tab].length === 0 ? (
          <NoResults
            title="No matches"
            description="Try a different search or clear the filters."
            action={
              <Button variant="outline" onClick={() => router.replace(pathname)}>
                Clear filters
              </Button>
            }
          />
        ) : tab === "people" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.people.map((c) => (
              <CreatorCard key={c.id} creator={c} />
            ))}
          </div>
        ) : tab === "posts" ? (
          <div className="mx-auto max-w-[640px] space-y-4">
            {results.posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        ) : tab === "raises" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.raises.map((r) => (
              <RaiseCard key={r.id} raise={r} />
            ))}
          </div>
        ) : tab === "opportunities" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.opportunities.map((o) => (
              <OpportunityCard key={o.id} opportunity={o} />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.organisations.map((o) => (
              <OrgCard key={o.id} org={o} openCount={openByOrg(o.id)} />
            ))}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Looking for something specific? Browse{" "}
        <Link href="/raises" className="underline">
          all Raises
        </Link>{" "}
        or{" "}
        <Link href="/opportunities" className="underline">
          all opportunities
        </Link>
        .
      </p>
    </div>
  );
}
