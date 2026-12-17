"use client";
/**
 * Opportunities Feed state (Feature Brief §5–8). SIMULATED in this browser:
 * - admin review decisions on external candidates, availability checks, source pauses, removals
 * - user reports on listings
 * - a small event log for the success measures (visits, views, saves, outbound clicks, reports)
 * Future tables: external_listings.review/availability, listing_checks, listing_reports, opportunity_events.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { TODAY } from "@/lib/formatters";
import type { ExternalSource, ListingAvailability, ListingReport } from "@/types";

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
const now = () => TODAY.toISOString();

export const useOpportunityFeed = create<FeedState>()(
  persist(
    (set) => ({
      review: {},
      checks: {},
      removed: [],
      sourceStatus: {},
      reports: [],
      reportStatus: {},
      events: [],
      decide: (id, decision, reason) =>
        set((s) => ({ review: { ...s.review, [id]: { decision, reason, at: now() } } })),
      check: (id, availability) => set((s) => ({ checks: { ...s.checks, [id]: { availability, checkedAt: now() } } })),
      remove: (id) => set((s) => ({ removed: s.removed.includes(id) ? s.removed : [...s.removed, id] })),
      restore: (id) => set((s) => ({ removed: s.removed.filter((x) => x !== id) })),
      setSourceStatus: (id, status) => set((s) => ({ sourceStatus: { ...s.sourceStatus, [id]: status } })),
      report: (r) =>
        set((s) => ({ reports: [{ ...r, id: `lr-${Date.now().toString(36)}`, at: now() }, ...s.reports] })),
      resolveReport: (id, status) => set((s) => ({ reportStatus: { ...s.reportStatus, [id]: status } })),
      track: (t, id, external) =>
        set((s) => {
          // One "visit" per browser per day keeps visit counts meaningful.
          if (t === "visit") {
            const day = new Date().toDateString();
            if (s.events.some((e) => e.t === "visit" && new Date(e.at).toDateString() === day)) return s;
          }
          return { events: [...s.events, { t, id, external, at: Date.now() }].slice(-MAX_EVENTS) };
        }),
    }),
    { name: "cp-opportunity-feed", skipHydration: true },
  ),
);
