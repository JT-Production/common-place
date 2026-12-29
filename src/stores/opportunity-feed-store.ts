"use client";
/**
 * Opportunities Feed state (Feature Brief §5–8). SIMULATED in this browser:
 * - admin review decisions on external candidates, availability checks, source pauses, removals
 * - user reports on listings
 * - a small event log for the success measures (visits, views, saves, outbound clicks, reports)
 * With BACKEND on (production), the admin hub and reports use Supabase instead (lib/backend/feed.ts) and
 * `track` also records each event in `opportunity_events`; this store then only de-duplicates visits.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { now } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { sendFeedEvent } from "@/lib/backend/feed";
import { useSession } from "@/stores/session-store";
import type { ExternalListing, ExternalSource, ListingAvailability, ListingReport } from "@/types";

export type FeedEventType = "visit" | "view" | "save" | "outbound" | "report";
export type FeedEvent = { t: FeedEventType; id?: string; external?: boolean; at: number };
export type ReviewDecision = { decision: "approved" | "rejected" | "duplicate"; reason?: string; at: string };
export type ListingCheck = { availability: ListingAvailability; checkedAt: string };

type FeedState = {
  review: Record<string, ReviewDecision>;
  checks: Record<string, ListingCheck>;
  removed: string[];
  sourceStatus: Record<string, ExternalSource["status"]>;
  reports: ListingReport[];
  reportStatus: Record<string, "dismissed" | "actioned">;
  events: FeedEvent[];
  /** Demo only: sources/listings added through the admin forms in this browser. */
  localSources: ExternalSource[];
  localListings: ExternalListing[];
  addSource: (s: ExternalSource) => void;
  addListing: (l: ExternalListing) => void;
  decide: (id: string, decision: ReviewDecision["decision"], reason?: string) => void;
  check: (id: string, availability: ListingAvailability) => void;
  remove: (id: string) => void;
  restore: (id: string) => void;
  setSourceStatus: (id: string, status: ExternalSource["status"]) => void;
  report: (r: Omit<ListingReport, "id" | "at">) => void;
  resolveReport: (id: string, status: "dismissed" | "actioned") => void;
  track: (t: FeedEventType, id?: string, external?: boolean) => void;
};

const MAX_EVENTS = 1000;
/** Mock-world clock, so "checked" dates line up with the seeded data. */
const nowIso = () => now().toISOString();

export const useOpportunityFeed = create<FeedState>()(
  persist(
    (set, get) => ({
      review: {},
      checks: {},
      removed: [],
      sourceStatus: {},
      reports: [],
      reportStatus: {},
      events: [],
      localSources: [],
      localListings: [],
      addSource: (src) => set((s) => ({ localSources: [src, ...s.localSources] })),
      addListing: (l) => set((s) => ({ localListings: [l, ...s.localListings] })),
      decide: (id, decision, reason) =>
        set((s) => ({ review: { ...s.review, [id]: { decision, reason, at: nowIso() } } })),
      check: (id, availability) =>
        set((s) => ({ checks: { ...s.checks, [id]: { availability, checkedAt: nowIso() } } })),
      remove: (id) => set((s) => ({ removed: s.removed.includes(id) ? s.removed : [...s.removed, id] })),
      restore: (id) => set((s) => ({ removed: s.removed.filter((x) => x !== id) })),
      setSourceStatus: (id, status) => set((s) => ({ sourceStatus: { ...s.sourceStatus, [id]: status } })),
      report: (r) =>
        set((s) => ({ reports: [{ ...r, id: `lr-${Date.now().toString(36)}`, at: nowIso() }, ...s.reports] })),
      resolveReport: (id, status) => set((s) => ({ reportStatus: { ...s.reportStatus, [id]: status } })),
      track: (t, id, external) => {
        // One "visit" per browser per day keeps visit counts meaningful.
        if (t === "visit") {
          const day = new Date().toDateString();
          if (get().events.some((e) => e.t === "visit" && new Date(e.at).toDateString() === day)) return;
        }
        set((s) => ({ events: [...s.events, { t, id, external, at: Date.now() }].slice(-MAX_EVENTS) }));
        const sb = BACKEND ? getSupabase() : null;
        if (sb) {
          const u = useSession.getState().user;
          void sendFeedEvent(sb, t, id, external, u?.authSource === "supabase" ? u.id : undefined);
        }
      },
    }),
    { name: "cp-opportunity-feed", skipHydration: true },
  ),
);
