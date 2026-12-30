"use client";
import { applications } from "@/mocks/applications";
import { useOpportunities, withDecisions } from "@/stores/opportunity-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { BACKEND } from "@/config/backend";
import type { DbApplication } from "@/lib/backend/orgs";
import type { Application } from "@/types";
import { useMyDbApplications } from "./use-db-opportunities";

/** Real-mode applications also carry their opportunity (with organisation) and private files. */
export type MyApplication = Application & Partial<Pick<DbApplication, "opportunity" | "files" | "portfolioUrl">>;

/**
 * The signed-in individual's applications. Real mode: from Supabase. Demo: seeded + submitted in this browser,
 * with local status changes.
 */
export function useMyApplications(): MyApplication[] {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const local = useOpportunities((s) => s.localApplications);
  const decisions = useOpportunities((s) => s.decisions);
  const db = useMyDbApplications();
  if (BACKEND) return db.data ?? [];
  if (!hydrated || !user) return [];
  return [...local, ...applications]
    .filter((a) => a.applicantId === user.id)
    .map((a) => withDecisions(a, decisions))
    .sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt));
}

/** Whether `useMyApplications` has its first answer (real mode waits for the query). */
export function useMyApplicationsReady() {
  const hydrated = useHydrated();
  const db = useMyDbApplications();
  const signedIn = useSession((s) => !!s.user);
  return hydrated && (!BACKEND || !signedIn || db.isFetched || db.isError);
}
