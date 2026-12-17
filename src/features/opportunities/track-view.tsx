"use client";
import { useEffect } from "react";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";

/** Records an opportunity detail view for the feed's success measures. Renders nothing. */
export function TrackView({ id, external = false }: { id: string; external?: boolean }) {
  const track = useOpportunityFeed((s) => s.track);
  useEffect(() => {
    // Wait a tick so the persisted store has rehydrated before we append.
    const t = setTimeout(() => track("view", id, external), 300);
    return () => clearTimeout(t);
  }, [id, external, track]);
  return null;
}
