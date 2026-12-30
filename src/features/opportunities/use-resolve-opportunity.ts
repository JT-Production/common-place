"use client";
import { getOpportunity } from "@/mocks/opportunities";
import { useOpportunities } from "@/stores/opportunity-store";
import { BACKEND } from "@/config/backend";
import type { Opportunity } from "@/types";
import { useMyDbApplications, usePublicOpportunities } from "./use-db-opportunities";

/**
 * Looks up an opportunity by id. Real mode: published opportunities plus the ones you've applied to (which may
 * since have closed). Demo: seeded data and opportunities created in this browser.
 */
export function useResolveOpportunity() {
  const local = useOpportunities((s) => s.localOpportunities);
  const pub = usePublicOpportunities();
  const mine = useMyDbApplications();
  return (id: string): Opportunity | undefined => {
    if (BACKEND)
      return pub.data?.find((o) => o.id === id) ?? mine.data?.find((a) => a.opportunityId === id)?.opportunity;
    return getOpportunity(id) ?? local.find((o) => o.id === id);
  };
}
