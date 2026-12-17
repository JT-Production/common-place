"use client";
import { applications } from "@/mocks/applications";
import { getInstitution } from "@/mocks/institutions";
import { opportunities } from "@/mocks/opportunities";
import { useOpportunities, withDecisions } from "@/stores/opportunity-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import type { Institution } from "@/types";

/**
 * Everything the institution workspace needs for the signed-in organisation:
 * seeded + locally-created opportunities (with status overrides) and the
 * applications to them (seeded + submitted in this browser, with decisions).
 */
export function useOrgData() {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const store = useOpportunities();
  const seededOrg = getInstitution(user?.orgId ?? "");
  // A newly registered institution has no seeded org: show an unverified shell.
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
  const orgId = org?.id ?? "";
  const opps = [...(hydrated ? store.localOpportunities : []), ...opportunities]
    .filter((o) => o.orgId === orgId)
    .map((o) => ({ ...o, status: (hydrated && store.opportunityStatus[o.id]) || o.status }));
  const oppIds = new Set(opps.map((o) => o.id));
  const apps = [...(hydrated ? store.localApplications : []), ...applications]
    .filter((a) => oppIds.has(a.opportunityId))
    .map((a) => (hydrated ? withDecisions(a, store.decisions) : a))
    .sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt));
  return { hydrated, user, org, opps, apps, store };
}
