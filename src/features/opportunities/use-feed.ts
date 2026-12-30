"use client";
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { toast } from "sonner";
import { opportunities } from "@/mocks/opportunities";
import {
  allExternalListings,
  externalSources,
  feedMetricsWeekly,
  seededListingReports,
} from "@/mocks/external-opportunities";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import * as feedDb from "@/lib/backend/feed";
import { useOpportunities } from "@/stores/opportunity-store";
import { useOpportunityFeed, type ReviewDecision } from "@/stores/opportunity-feed-store";
import { useSession } from "@/stores/session-store";
import { usePublicOpportunities } from "./use-db-opportunities";
import { dedupe, fromExternal, fromOpportunity, type FeedItem } from "./feed";
import type { ExternalListing, ExternalSource, ListingAvailability, ListingReport, ListingReportReason } from "@/types";

const EMPTY_SOURCES: ExternalSource[] = [];
const EMPTY_LISTINGS: ExternalListing[] = [];

/**
 * External sources + listings. Demo: seeded mocks plus anything added in this browser.
 * BACKEND: Supabase (RLS returns approved listings to everyone, everything to admins).
 */
export function useCatalog() {
  const localSources = useOpportunityFeed((s) => s.localSources);
  const localListings = useOpportunityFeed((s) => s.localListings);
  const viewer = useSession((s) => (s.user?.authSource === "supabase" ? s.user.id : "public"));
  const q = useQuery({
    queryKey: ["feed-catalog", viewer],
    queryFn: () => feedDb.fetchCatalog(getSupabase()!),
    enabled: BACKEND,
    staleTime: 30_000,
  });
  return useMemo(() => {
    const sources = BACKEND ? (q.data?.sources ?? EMPTY_SOURCES) : [...localSources, ...externalSources];
    const byId = new Map(sources.map((s) => [s.id, s]));
    const raw = BACKEND ? (q.data?.listings ?? EMPTY_LISTINGS) : [...localListings, ...allExternalListings];
    const listings = raw.map((l) => (l.source ? l : { ...l, source: byId.get(l.sourceId) }));
    return {
      sources,
      listings,
      ready: !BACKEND || q.isFetched,
      error: BACKEND ? (q.error as Error | null) : null,
      getSource: (id: string) => byId.get(id),
      getById: (id: string) => listings.find((l) => l.id === id),
      getBySlug: (slug: string) => listings.find((l) => l.slug === slug),
    };
  }, [q.data, q.isFetched, q.error, localSources, localListings]);
}

/** Effective moderation state of external listings (local decisions in demo, database columns in BACKEND). */
export function useExternalState() {
  const catalog = useCatalog();
  const local = useOpportunityFeed(
    useShallow((s) => ({ review: s.review, checks: s.checks, removed: s.removed, sourceStatus: s.sourceStatus })),
  );
  return useMemo(() => {
    let review = local.review;
    let checks = local.checks;
    let removed = local.removed;
    let sourceStatus = local.sourceStatus;
    if (BACKEND) {
      review = {};
      catalog.listings.forEach((l) => {
        if (l.reviewDecision)
          review[l.id] = { decision: l.reviewDecision, reason: l.reviewReason, at: l.reviewedAt ?? l.fetchedAt };
      });
      checks = {};
      removed = catalog.listings.filter((l) => l.removed).map((l) => l.id);
      sourceStatus = {};
    }
    const sourceOf = (id: string) => sourceStatus[id] ?? catalog.getSource(id)?.status ?? "paused";
    const reviewOf = (l: ExternalListing): ExternalListing["review"] => {
      const d = review[l.id]?.decision;
      if (d === "approved") return "approved";
      if (d === "rejected" || d === "duplicate") return "rejected";
      return l.review;
    };
    /** Listed in the feed: approved, not removed, and its source isn't paused. */
    const isListed = (l: ExternalListing) =>
      reviewOf(l) === "approved" && !removed.includes(l.id) && sourceOf(l.sourceId) !== "paused";
    return { ...catalog, review, checks, removed, sourceOf, reviewOf, isListed };
  }, [catalog, local]);
}

/** Everything the public feed may show, de-duplicated. Commonplace opportunities + approved external listings. */
export function useFeedItems() {
  const localOpps = useOpportunities((s) => s.localOpportunities);
  const statusOverrides = useOpportunities((s) => s.opportunityStatus);
  const ext = useExternalState();
  // Real mode: organisations' published opportunities from Supabase (no demo organisations).
  const db = usePublicOpportunities();
  return useMemo(() => {
    const source = BACKEND
      ? (db.data ?? [])
      : [...localOpps, ...opportunities].map((o) => ({ ...o, status: statusOverrides[o.id] ?? o.status }));
    const commonplace = source.filter((o) => o.status === "open" || o.status === "closed").map(fromOpportunity);
    const external = ext.listings.filter(ext.isListed).map((l) => fromExternal(l, ext.checks[l.id]));
    const { items, removed } = dedupe([...commonplace, ...external]);
    return { items, duplicates: removed, external, ready: ext.ready && (!BACKEND || db.isFetched) };
  }, [localOpps, statusOverrides, ext, db.data, db.isFetched]);
}

/** Resolve any saved opportunity id (Commonplace or external) to a FeedItem, even if no longer listed. */
export function useResolveFeedItem() {
  const localOpps = useOpportunities((s) => s.localOpportunities);
  const ext = useExternalState();
  const db = usePublicOpportunities();
  return (id: string): FeedItem | undefined => {
    const o = BACKEND
      ? db.data?.find((x) => x.id === id)
      : (opportunities.find((x) => x.id === id) ?? localOpps.find((x) => x.id === id));
    if (o) return fromOpportunity(o);
    const l = ext.getById(id);
    if (!l) return undefined;
    const item = fromExternal(l, ext.checks[l.id]);
    return ext.isListed(l) ? item : { ...item, status: "unavailable" };
  };
}

/* ───────────── Admin: actions, reports, metrics ───────────── */

/**
 * Moderation actions with one API for both modes. Each resolves to `true` on success; failures show a toast.
 * BACKEND writes go through RLS (admins only) and are audit-logged by database triggers.
 */
export function useFeedActions() {
  const store = useOpportunityFeed(
    useShallow((s) => ({
      decide: s.decide,
      check: s.check,
      remove: s.remove,
      restore: s.restore,
      setSourceStatus: s.setSourceStatus,
      resolveReport: s.resolveReport,
      addSource: s.addSource,
      addListing: s.addListing,
      report: s.report,
    })),
  );
  const qc = useQueryClient();
  return useMemo(() => {
    const run =
      <A extends unknown[]>(
        db: (sb: NonNullable<ReturnType<typeof getSupabase>>, ...a: A) => Promise<unknown>,
        demo: (...a: A) => void,
      ) =>
      async (...a: A): Promise<boolean> => {
        if (!BACKEND) {
          demo(...a);
          return true;
        }
        const sb = getSupabase();
        if (!sb) return false;
        try {
          await db(sb, ...a);
          return true;
        } catch (e) {
          toast.error("Couldn't save that", { description: e instanceof Error ? e.message : String(e) });
          return false;
        } finally {
          void qc.invalidateQueries({ queryKey: ["feed-catalog"] });
          void qc.invalidateQueries({ queryKey: ["feed-reports"] });
        }
      };
    return {
      decide: run(
        (sb, id: string, d: ReviewDecision["decision"], reason?: string) => feedDb.decideListing(sb, id, d, reason),
        store.decide,
      ),
      check: run((sb, id: string, a: ListingAvailability) => feedDb.checkListing(sb, id, a), store.check),
      remove: run(
        (sb, id: string, reason?: string) => feedDb.setListingRemoved(sb, id, true, reason),
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        (id: string, _reason?: string) => store.remove(id),
      ),
      restore: run((sb, id: string) => feedDb.setListingRemoved(sb, id, false), store.restore),
      setSourceStatus: run(
        (sb, id: string, st: ExternalSource["status"]) => feedDb.setSourceStatus(sb, id, st),
        store.setSourceStatus,
      ),
      resolveReport: run(
        (sb, id: string, st: "dismissed" | "actioned") => feedDb.resolveListingReport(sb, id, st),
        store.resolveReport,
      ),
      report: run(
        (
          sb,
          r: {
            listingId: string;
            listingTitle: string;
            reason: ListingReportReason;
            details?: string;
            reporter?: string;
          },
        ) => feedDb.reportListing(sb, r.listingId, r.reason, r.details),
        store.report,
      ),
      addSource: run(
        (sb, s: ExternalSource) =>
          feedDb.createSource(sb, {
            name: s.name,
            domain: s.domain,
            homepage: s.homepage,
            method: s.method,
            basis: s.basis,
            categories: s.categories,
            check_every_hours: s.checkEveryHours,
            feed_url: s.feedUrl ?? null,
            status: s.status,
            default_type: s.defaultType,
            default_regions: s.defaultRegions,
          }),
        store.addSource,
      ),
      addListing: run(
        (sb, l: ExternalListing) =>
          feedDb.createListing(sb, {
            source_id: l.sourceId,
            url: l.url,
            title: l.title,
            organisation: l.organisation,
            summary: l.summary,
            description: l.description,
            type: l.type,
            location: l.location,
            remote: l.remote,
            regions: l.regions,
            eligibility: l.eligibility ?? [],
            amount: l.amount ?? null,
            compensation: l.compensation ?? null,
            closes_at: l.closesAt ?? null,
            category_slugs: l.categorySlugs,
            skills: l.skills ?? [],
          }),
        store.addListing,
      ),
    };
  }, [store, qc]);
}

/** Listing reports + their resolution status. */
export function useListingReports() {
  const local = useOpportunityFeed((s) => s.reports);
  const localStatus = useOpportunityFeed((s) => s.reportStatus);
  const isAdmin = useSession((s) => s.user?.role === "admin" && s.user.authSource === "supabase");
  const q = useQuery({
    queryKey: ["feed-reports"],
    queryFn: () => feedDb.fetchListingReports(getSupabase()!),
    enabled: BACKEND && isAdmin,
  });
  return useMemo(() => {
    const all: ListingReport[] = BACKEND ? (q.data?.reports ?? []) : [...local, ...seededListingReports];
    const status = BACKEND ? (q.data?.status ?? {}) : localStatus;
    return { all, status, open: all.filter((r) => !status[r.id]) };
  }, [q.data, local, localStatus]);
}

/** Weekly success measures: demo figures, or `feed_metrics()` from opportunity_events. */
export function useFeedMetrics() {
  const isAdmin = useSession((s) => s.user?.role === "admin" && s.user.authSource === "supabase");
  const q = useQuery({
    queryKey: ["feed-metrics"],
    queryFn: () => feedDb.fetchFeedMetrics(getSupabase()!, 8),
    enabled: BACKEND && isAdmin,
  });
  return {
    weeks: BACKEND ? (q.data ?? []) : feedMetricsWeekly,
    live: BACKEND,
    error: q.error as Error | null,
  };
}
