"use client";
import { getOpportunity } from "@/mocks/opportunities";
import { useOpportunities } from "@/stores/opportunity-store";

/** Looks up an opportunity by id in seeded data and opportunities created in this browser. */
export function useResolveOpportunity() {
  const local = useOpportunities((s) => s.localOpportunities);
  return (id: string) => getOpportunity(id) ?? local.find((o) => o.id === id);
}
