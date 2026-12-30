"use client";
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { applications } from "@/mocks/applications";
import { getInstitution } from "@/mocks/institutions";
import { opportunities } from "@/mocks/opportunities";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { fetchMyOrg, fetchOrgApplications, fetchOrgOpportunities, type DbApplication } from "@/lib/backend/orgs";
import { useOpportunities, withDecisions } from "@/stores/opportunity-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import type { Application, Institution, Opportunity } from "@/types";

const sb = () => getSupabase()!;
const NO_OPPS: Opportunity[] = [];
const NO_APPS: DbApplication[] = [];

/** True when the signed-in user is a real (Supabase) organisation login. */
export function useLiveOrg() {
  return useSession((s) => BACKEND && s.user?.authSource === "supabase" && s.user.accountType === "institution");
}

/** The signed-in organisation (database in real mode, mocks in the demo). */
export function useMyOrg() {
  const user = useSession((s) => s.user);
  const live = useLiveOrg();
  const q = useQuery({
    queryKey: ["my-org", user?.id],
    queryFn: () => fetchMyOrg(sb(), user!.id),
    enabled: live && !!user,
    staleTime: 30_000,
  });
  if (live) return { org: q.data ?? undefined, ready: q.isFetched, error: q.error as Error | null, live };
  return { org: user ? getInstitution(user.orgId ?? "") : undefined, ready: true, error: null, live };
}

/** Refresh workspace data after a change. */
export function useInvalidateOrg() {
  const qc = useQueryClient();
  return () => {
    for (const k of [
      "my-org",
      "org-opps",
      "org-apps",
      "application",
      "opportunity",
      "public-opps",
      "public-orgs",
      "my-apps",
      "org-page",
    ])
      void qc.invalidateQueries({ queryKey: [k] });
  };
}

/**
 * Everything the institution workspace needs for the signed-in organisation.
 * Real mode: the organisation, its opportunities (drafts included) and applications to them, from Supabase.
 * Demo: seeded + locally-created opportunities (with status overrides) and applications (with local decisions).
 */
export function useOrgData() {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const store = useOpportunities();
  const { org: myOrg, ready: orgReady, error: orgError, live } = useMyOrg();
  const orgId = myOrg?.id ?? "";
  const oppsQ = useQuery({
    queryKey: ["org-opps", orgId],
    queryFn: () => fetchOrgOpportunities(sb(), orgId),
    enabled: live && !!orgId,
  });
  const appsQ = useQuery({
    queryKey: ["org-apps", orgId],
    queryFn: () => fetchOrgApplications(sb(), orgId),
    enabled: live && !!orgId,
  });

  const demo = useMemo(() => {
    if (live) return null;
    const seededOrg = myOrg;
    // A newly registered demo institution has no seeded org: show an unverified shell.
    const org: Institution | undefined =
      seededOrg ??
      (user?.accountType === "institution"
        ? {
            id: user.id,
            slug: user.username,
            name: user.orgName || user.name,
            kind: "other",
            logo: "",
            cover: "",
            tagline: "",
            mission: "",
            description: "",
            industry: "",
            location: user.location ?? "",
            website: "",
            socials: [],
            verification: "unverified",
            canPublish: false,
            followers: 0,
            joinedAt: user.joinedAt,
            contactEmail: user.email,
          }
        : undefined);
    const id = org?.id ?? "";
    const opps = [...(hydrated ? store.localOpportunities : []), ...opportunities]
      .filter((o) => o.orgId === id)
      .map((o) => ({ ...o, status: (hydrated && store.opportunityStatus[o.id]) || o.status }));
    const oppIds = new Set(opps.map((o) => o.id));
    const apps: Application[] = [...(hydrated ? store.localApplications : []), ...applications]
      .filter((a) => oppIds.has(a.opportunityId))
      .map((a) => (hydrated ? withDecisions(a, store.decisions) : a))
      .sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt));
    return { org, opps, apps };
  }, [live, myOrg, user, hydrated, store]);

  if (live) {
    const missing = orgReady && !myOrg && !orgError;
    return {
      hydrated: hydrated && orgReady && (!orgId || (oppsQ.isFetched && appsQ.isFetched)),
      user,
      org: myOrg,
      opps: oppsQ.data ?? NO_OPPS,
      apps: (appsQ.data ?? NO_APPS) as Application[],
      store,
      live: true as const,
      error:
        orgError ??
        (oppsQ.error as Error | null) ??
        (appsQ.error as Error | null) ??
        (missing ? new Error("No organisation is linked to this login. Contact support.") : null),
    };
  }
  return { hydrated, user, ...demo!, store, live: false as const, error: null };
}

/** New (unreviewed) applications for the signed-in organisation — the workspace nav badge. */
export function useOrgInbox(): number | undefined {
  const live = useLiveOrg();
  const user = useSession((s) => s.user);
  const q = useQuery({
    queryKey: ["org-apps", "inbox", user?.id],
    // RLS returns only applications to this organisation's opportunities.
    queryFn: async () => {
      const { count } = await sb()
        .from("opportunity_applications")
        .select("id", { count: "exact", head: true })
        .eq("status", "submitted");
      return count ?? 0;
    },
    enabled: live,
    staleTime: 30_000,
  });
  return q.data || undefined;
}
