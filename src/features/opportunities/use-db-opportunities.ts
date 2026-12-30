"use client";
import { useQuery } from "@tanstack/react-query";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import {
  fetchApplication,
  fetchMyApplications,
  fetchOpportunityBySlug,
  fetchPublicOpportunities,
  fetchPublicOrgs,
} from "@/lib/backend/orgs";
import { useSession } from "@/stores/session-store";

const sb = () => getSupabase()!;

/** Published opportunities from organisations (real mode only; the demo uses mocks). */
export function usePublicOpportunities(enabled = true) {
  return useQuery({
    queryKey: ["public-opps"],
    queryFn: () => fetchPublicOpportunities(sb()),
    enabled: BACKEND && enabled,
    staleTime: 60_000,
  });
}

/** Verified organisations (real mode only). */
export function usePublicOrgs(enabled = true) {
  return useQuery({
    queryKey: ["public-orgs"],
    queryFn: () => fetchPublicOrgs(sb()),
    enabled: BACKEND && enabled,
    staleTime: 60_000,
  });
}

/** One opportunity by slug, read with the visitor's session (owners and admins also see drafts). */
export function useDbOpportunity(slug: string, enabled = true) {
  const viewer = useSession((s) => (s.user?.authSource === "supabase" ? s.user.id : "public"));
  return useQuery({
    queryKey: ["opportunity", slug, viewer],
    queryFn: () => fetchOpportunityBySlug(sb(), slug),
    enabled: BACKEND && enabled,
  });
}

/** The signed-in member's applications. */
export function useMyDbApplications() {
  const uid = useSession((s) => (s.user?.authSource === "supabase" ? s.user.id : null));
  return useQuery({
    queryKey: ["my-apps", uid],
    queryFn: () => fetchMyApplications(sb(), uid!),
    enabled: BACKEND && !!uid,
  });
}

export function useDbApplication(id: string) {
  const uid = useSession((s) => (s.user?.authSource === "supabase" ? s.user.id : null));
  return useQuery({
    queryKey: ["application", id, uid],
    queryFn: () => fetchApplication(sb(), id),
    enabled: BACKEND && !!uid,
  });
}
