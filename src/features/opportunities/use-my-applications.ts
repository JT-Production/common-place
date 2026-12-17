"use client";
import { applications } from "@/mocks/applications";
import { useOpportunities, withDecisions } from "@/stores/opportunity-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";

/** The signed-in individual's applications: seeded + submitted in this browser, with local status changes. */
export function useMyApplications() {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const local = useOpportunities((s) => s.localApplications);
  const decisions = useOpportunities((s) => s.decisions);
  if (!hydrated || !user) return [];
  return [...local, ...applications]
    .filter((a) => a.applicantId === user.id)
    .map((a) => withDecisions(a, decisions))
    .sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt));
}
