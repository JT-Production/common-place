"use client";
/**
 * Opportunities Feed data access (Phase 1, supabase/migrations/0003_opportunity_feed.sql).
 * Rows are mapped to the same `ExternalSource` / `ExternalListing` / `ListingReport` types the mock data
 * uses, so the feed, cards, filters and admin hub render unchanged.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ExternalListing,
  ExternalSource,
  ListingAvailability,
  ListingReport,
  ListingReportReason,
  OpportunityCategory,
  OpportunityType,
  Region,
} from "@/types";

export type SourceRow = {
  id: string;
  name: string;
  domain: string;
  homepage: string;
  method: ExternalSource["method"];
  basis: string;
  status: ExternalSource["status"];
  categories: string[];
  check_every_hours: number;
  feed_url: string | null;
  default_type: string;
  default_regions: string[];
  last_sync_at: string | null;
  added_at: string;
};

export type ListingRow = {
  id: string;
  slug: string;
  source_id: string;
  external_id: string | null;
  url: string;
  title: string;
  organisation: string;
  summary: string;
  description: string[];
  type: OpportunityType;
  location: string;
  remote: boolean;
  regions: string[];
  eligibility: string[];
  amount: ExternalListing["amount"] | null;
  compensation: string | null;
  closes_at: string | null;
  posted_at: string;
  fetched_at: string;
  last_checked_at: string;
  availability: ListingAvailability;
  category_slugs: string[];
  skills: string[];
  review: "pending" | "approved" | "rejected" | "duplicate";
  review_reason: string | null;
  reviewed_at: string | null;
  removed_at: string | null;
  removed_reason: string | null;
};

export const toSource = (r: SourceRow): ExternalSource => ({
  id: r.id,
  name: r.name,
  domain: r.domain,
  homepage: r.homepage,
  method: r.method,
  basis: r.basis,
  status: r.status,
  categories: r.categories as OpportunityCategory[],
  checkEveryHours: r.check_every_hours,
  lastSyncAt: r.last_sync_at ?? r.added_at,
  addedAt: r.added_at,
  feedUrl: r.feed_url ?? undefined,
  defaultType: r.default_type as OpportunityType,
  defaultRegions: r.default_regions as Region[],
});

export const toListing = (r: ListingRow, sources: Map<string, ExternalSource>): ExternalListing => ({
  id: r.id,
  slug: r.slug,
  sourceId: r.source_id,
  source: sources.get(r.source_id),
  url: r.url,
  title: r.title,
  organisation: r.organisation,
  summary: r.summary,
  description: r.description,
  type: r.type,
  location: r.location,
  remote: r.remote,
  regions: r.regions as Region[],
  eligibility: r.eligibility.length ? r.eligibility : undefined,
  amount: r.amount ?? undefined,
  compensation: r.compensation ?? undefined,
  closesAt: r.closes_at ?? undefined,
  postedAt: r.posted_at,
  fetchedAt: r.fetched_at,
  lastCheckedAt: r.last_checked_at,
  availability: r.availability,
  categorySlugs: r.category_slugs,
  skills: r.skills,
  review: r.review === "duplicate" ? "rejected" : r.review,
  reviewDecision: r.review === "pending" ? undefined : r.review,
  reviewReason: r.review_reason ?? undefined,
  reviewedAt: r.reviewed_at ?? undefined,
  removed: !!r.removed_at,
});

export type Catalog = { sources: ExternalSource[]; listings: ExternalListing[] };

/** Public: approved listings from active sources (RLS). Admins get everything, including the queue. */
export async function fetchCatalog(sb: SupabaseClient): Promise<Catalog> {
  const [s, l] = await Promise.all([
    sb.from("opportunity_sources").select("*").order("name"),
    sb.from("external_listings").select("*").order("posted_at", { ascending: false }).limit(1000),
  ]);
  if (s.error) throw s.error;
  if (l.error) throw l.error;
  const sources = (s.data as SourceRow[]).map(toSource);
  const byId = new Map(sources.map((x) => [x.id, x]));
  return { sources, listings: (l.data as ListingRow[]).map((r) => toListing(r, byId)) };
}

type ReportRow = {
  id: string;
  listing_id: string;
  reason: ListingReportReason;
  details: string | null;
  status: "open" | "dismissed" | "actioned";
  created_at: string;
  listing: { title: string } | null;
};

export async function fetchListingReports(sb: SupabaseClient) {
  const { data, error } = await sb
    .from("listing_reports")
    .select("id, listing_id, reason, details, status, created_at, listing:external_listings(title)")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const rows = data as unknown as ReportRow[];
  const reports: ListingReport[] = rows.map((r) => ({
    id: r.id,
    listingId: r.listing_id,
    listingTitle: r.listing?.title ?? "Listing",
    reason: r.reason,
    details: r.details ?? undefined,
    reporter: "Signed-in member",
    at: r.created_at,
  }));
  const status: Record<string, "dismissed" | "actioned"> = {};
  rows.forEach((r) => r.status !== "open" && (status[r.id] = r.status));
  return { reports, status };
}

export type WeeklyMetrics = {
  week: string;
  visits: number;
  returning: number;
  views: number;
  saves: number;
  outbound: number;
  reports: number;
};

export async function fetchFeedMetrics(sb: SupabaseClient, weeks = 8): Promise<WeeklyMetrics[]> {
  const { data, error } = await sb.rpc("feed_metrics", { num_weeks: weeks });
  if (error) throw error;
  return (data as Record<string, string | number>[]).map((r) => ({
    week: new Date(String(r.week)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
    visits: Number(r.visits),
    returning: Number(r.returning_visitors),
    views: Number(r.views),
    saves: Number(r.saves),
    outbound: Number(r.outbound),
    reports: Number(r.reports),
  }));
}

/* ───────────── Admin writes (RLS: admins only; audit_logs is written by triggers) ───────────── */

const ok = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

export const decideListing = async (
  sb: SupabaseClient,
  id: string,
  decision: "approved" | "rejected" | "duplicate",
  reason?: string,
) => {
  const {
    data: { user },
  } = await sb.auth.getUser();
  ok(
    await sb
      .from("external_listings")
      .update({
        review: decision,
        review_reason: reason ?? null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user?.id,
      })
      .eq("id", id),
  );
};

export const checkListing = async (sb: SupabaseClient, id: string, availability: ListingAvailability) => {
  ok(await sb.from("listing_checks").insert({ listing_id: id, availability, note: "Checked by an admin" }));
  ok(
    await sb.from("external_listings").update({ availability, last_checked_at: new Date().toISOString() }).eq("id", id),
  );
};

export const setListingRemoved = async (sb: SupabaseClient, id: string, removed: boolean, reason?: string) =>
  ok(
    await sb
      .from("external_listings")
      .update({
        removed_at: removed ? new Date().toISOString() : null,
        removed_reason: removed ? (reason ?? null) : null,
      })
      .eq("id", id),
  );

export const setSourceStatus = async (sb: SupabaseClient, id: string, status: ExternalSource["status"]) =>
  ok(await sb.from("opportunity_sources").update({ status }).eq("id", id));

export const resolveListingReport = async (sb: SupabaseClient, id: string, status: "dismissed" | "actioned") => {
  const {
    data: { user },
  } = await sb.auth.getUser();
  ok(
    await sb
      .from("listing_reports")
      .update({ status, resolved_at: new Date().toISOString(), resolved_by: user?.id })
      .eq("id", id),
  );
};

export type NewSource = Pick<SourceRow, "name" | "domain" | "homepage" | "method" | "basis" | "categories"> & {
  check_every_hours?: number;
  feed_url?: string | null;
  status?: ExternalSource["status"];
  default_type?: string;
  default_regions?: string[];
};
export const createSource = async (sb: SupabaseClient, s: NewSource) => {
  const { data, error } = await sb.from("opportunity_sources").insert(s).select("*").single<SourceRow>();
  if (error) throw new Error(error.message);
  return toSource(data);
};

export type NewListing = Pick<
  ListingRow,
  | "source_id"
  | "url"
  | "title"
  | "organisation"
  | "summary"
  | "description"
  | "type"
  | "location"
  | "remote"
  | "regions"
  | "eligibility"
  | "amount"
  | "compensation"
  | "closes_at"
  | "category_slugs"
  | "skills"
>;
/** Manual "Add listing" (MVP ingestion). Always lands in the review queue as `pending`. */
export const createListing = async (sb: SupabaseClient, l: NewListing) => {
  const { data, error } = await sb
    .from("external_listings")
    .insert({ ...l, review: "pending" })
    .select("id, slug")
    .single<{ id: string; slug: string }>();
  if (error) throw new Error(error.message);
  return data;
};

/* ───────────── Member writes ───────────── */

export const reportListing = async (
  sb: SupabaseClient,
  listingId: string,
  reason: ListingReportReason,
  details?: string,
) => {
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) throw new Error("Sign in to report a listing.");
  ok(
    await sb
      .from("listing_reports")
      .insert({ listing_id: listingId, reason, details: details ?? null, reporter_id: user.id }),
  );
};

const ANON_KEY = "cp-anon-id";
function anonId() {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Fire-and-forget analytics event for the feed's success measures. Never throws. */
export async function sendFeedEvent(
  sb: SupabaseClient,
  type: "visit" | "view" | "save" | "outbound" | "report",
  opportunityId?: string,
  external?: boolean,
  userId?: string,
) {
  try {
    await sb.from("opportunity_events").insert({
      type,
      opportunity_id: opportunityId ?? null,
      external: !!external,
      user_id: userId ?? null,
      anon_id: anonId(),
    });
  } catch {
    /* analytics must never break the page */
  }
}
