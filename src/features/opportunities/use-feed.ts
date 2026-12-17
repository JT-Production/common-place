"use client";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { opportunities } from "@/mocks/opportunities";
import { allExternalListings, externalSources } from "@/mocks/external-opportunities";
import { useOpportunities } from "@/stores/opportunity-store";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { dedupe, fromExternal, fromOpportunity, type FeedItem } from "./feed";
import type { ExternalListing } from "@/types";

/** Effective moderation state of an external listing after local admin decisions. */
export function useExternalState() {
  const { review, checks, removed, sourceStatus } = useOpportunityFeed(
    useShallow((s) => ({ review: s.review, checks: s.checks, removed: s.removed, sourceStatus: s.sourceStatus })),
  );
  return useMemo(() => {
    const sourceOf = (id: string) => {
      const src = externalSources.find((s) => s.id === id);
      return sourceStatus[id] ?? src?.status ?? "paused";
    };
    const reviewOf = (l: ExternalListing) => {
      const d = review[l.id]?.decision;
      if (d === "approved") return "approved";
      if (d === "rejected" || d === "duplicate") return "rejected";
      return l.review;
    };
    /** Listed in the feed: approved, not removed, and its source isn't paused. */
    const isListed = (l: ExternalListing) =>
      reviewOf(l) === "approved" && !removed.includes(l.id) && sourceOf(l.sourceId) !== "paused";
    return { review, checks, removed, sourceOf, reviewOf, isListed };
  }, [review, checks, removed, sourceStatus]);
}

/** Everything the public feed may show, de-duplicated. Seeded + browser-local Commonplace listings + approved external ones. */
export function useFeedItems() {
  const localOpps = useOpportunities((s) => s.localOpportunities);
  const statusOverrides = useOpportunities((s) => s.opportunityStatus);
  const ext = useExternalState();
  return useMemo(() => {
    const commonplace = [...localOpps, ...opportunities]
      .map((o) => ({ ...o, status: statusOverrides[o.id] ?? o.status }))
      .filter((o) => o.status === "open" || o.status === "closed")
      .map(fromOpportunity);
    const external = allExternalListings.filter(ext.isListed).map((l) => fromExternal(l, ext.checks[l.id]));
    const { items, removed } = dedupe([...commonplace, ...external]);
    return { items, duplicates: removed, external };
  }, [localOpps, statusOverrides, ext]);
}

/** Resolve any saved opportunity id (Commonplace or external) to a FeedItem, even if no longer listed. */
export function useResolveFeedItem() {
  const localOpps = useOpportunities((s) => s.localOpportunities);
  const ext = useExternalState();
  return (id: string): FeedItem | undefined => {
    const o = opportunities.find((x) => x.id === id) ?? localOpps.find((x) => x.id === id);
    if (o) return fromOpportunity(o);
    const l = allExternalListings.find((x) => x.id === id);
    if (!l) return undefined;
    const item = fromExternal(l, ext.checks[l.id]);
    return ext.isListed(l) ? item : { ...item, status: "unavailable" };
  };
}
