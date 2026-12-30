"use client";
/**
 * Raise hooks for client components. Real-DB mode (BACKEND) reads Supabase through RLS; the demo uses the
 * seeded world. Query keys all start with "raises" so one invalidation refreshes every list after a change.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BACKEND, isUuid } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import {
  fetchAdminRaises,
  fetchFeaturedRaises,
  fetchRaiseById,
  fetchRaises,
  fetchRaisesByCreator,
  fetchRaisesByIds,
  searchRaises,
} from "@/lib/backend/raises";
import { publicRaises, raises as demoRaises } from "@/mocks/raises";
import { raisesService } from "@/services/raises.service";
import type { RaiseWithCreator } from "@/services/types";

const sb = () => getSupabase()!;
const EMPTY: RaiseWithCreator[] = [];

/** Every public Raise (active, completed, ended) — for in-page search/filter views like Discover. */
export function usePublicRaises(): { raises: RaiseWithCreator[]; ready: boolean } {
  const q = useQuery({
    queryKey: ["raises", "public-all"],
    queryFn: async () => (await fetchRaises(sb(), { status: "all", sort: "newest", pageSize: 200 })).items,
    enabled: BACKEND,
    staleTime: 60_000,
  });
  const demo = useMemo(() => (BACKEND ? EMPTY : publicRaises.map(raisesService.withCreator)), []);
  return BACKEND ? { raises: q.data ?? EMPTY, ready: q.isFetched } : { raises: demo, ready: true };
}

export function useFeaturedRaises(n = 6) {
  const q = useQuery({
    queryKey: ["raises", "featured", n],
    queryFn: () => fetchFeaturedRaises(sb(), n),
    enabled: BACKEND,
    staleTime: 60_000,
  });
  return BACKEND ? (q.data ?? EMPTY) : raisesService.featured().slice(0, n);
}

/** A person's Raises. `includePrivate` (owner's own view) adds drafts, pending and rejected ones. */
export function useCreatorRaises(creatorId: string | undefined, includePrivate = false) {
  const enabled = BACKEND && !!creatorId && isUuid(creatorId);
  const q = useQuery({
    queryKey: ["raises", "creator", creatorId, includePrivate],
    queryFn: () => fetchRaisesByCreator(sb(), creatorId!, includePrivate),
    enabled,
  });
  const demo = useMemo(
    () => (BACKEND || !creatorId ? EMPTY : raisesService.byCreator(creatorId, includePrivate)),
    [creatorId, includePrivate],
  );
  return { raises: BACKEND ? (q.data ?? EMPTY) : demo, ready: BACKEND ? !enabled || q.isFetched : true };
}

export function useRaisesByIds(ids: string[]): RaiseWithCreator[] {
  const uuids = BACKEND ? ids.filter(isUuid) : [];
  const key = uuids.join(",");
  const q = useQuery({
    queryKey: ["raises", "ids", key],
    queryFn: () => fetchRaisesByIds(sb(), uuids),
    enabled: BACKEND && uuids.length > 0,
  });
  return useMemo(() => {
    if (!BACKEND) return ids.map((id) => raisesService.getByIdSync(id)).filter((r): r is RaiseWithCreator => !!r);
    const byId = new Map((q.data ?? []).map((r) => [r.id, r]));
    return uuids.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, key, ids]);
}

/** One Raise by id (e.g. a Raise attached to a post). */
export function useRaise(id: string | undefined | null) {
  const enabled = BACKEND && !!id && isUuid(id);
  const q = useQuery({
    queryKey: ["raises", "id", id],
    queryFn: () => fetchRaiseById(sb(), id!),
    enabled,
    staleTime: 60_000,
  });
  if (!id) return null;
  return BACKEND ? (q.data ?? null) : raisesService.getByIdSync(id);
}

export function useRaiseSuggestions(q: string) {
  const query = useQuery({
    queryKey: ["raises", "suggest", q],
    queryFn: () => searchRaises(sb(), q, 5),
    enabled: BACKEND && q.trim().length > 1,
    staleTime: 30_000,
  });
  return BACKEND ? (query.data ?? EMPTY) : raisesService.suggestions(q);
}

/** Admin: every submitted Raise (all statuses except drafts). */
export function useAdminRaises() {
  const q = useQuery({
    queryKey: ["raises", "admin"],
    queryFn: () => fetchAdminRaises(sb()),
    enabled: BACKEND,
  });
  const demo = useMemo(() => (BACKEND ? EMPTY : demoRaises.map(raisesService.withCreator)), []);
  return {
    raises: BACKEND ? (q.data ?? EMPTY) : demo,
    ready: BACKEND ? q.isFetched : true,
    error: q.error,
    refetch: q.refetch,
  };
}

/**
 * Admin nav badges (real-DB mode): Raises waiting for review, extension requests, reports, support tickets and
 * contact messages, IDs and organisations waiting for verification. Missing tables (before 0007) count as 0.
 */
export function useAdminRaiseQueue(enabled: boolean) {
  const q = useQuery({
    queryKey: ["raises", "admin-queue"],
    queryFn: async () => {
      const c = sb();
      const [r, e, rep, t, ids, orgs, contact] = await Promise.all([
        c.from("raises").select("id", { count: "exact", head: true }).eq("status", "pending"),
        c.from("raise_extensions").select("id", { count: "exact", head: true }).eq("status", "pending"),
        c.from("content_reports").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
        c.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open"),
        c.from("verification_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        c.from("organisations").select("id", { count: "exact", head: true }).eq("verification", "pending"),
        c.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new"),
      ]);
      return {
        reviews: r.count ?? 0,
        extensions: e.count ?? 0,
        reports: rep.count ?? 0,
        tickets: (t.count ?? 0) + (contact.count ?? 0),
        verification: ids.count ?? 0,
        institutions: orgs.count ?? 0,
      };
    },
    enabled: BACKEND && enabled,
    staleTime: 30_000,
  });
  return {
    reviews: q.data?.reviews || undefined,
    extensions: q.data?.extensions || undefined,
    reports: q.data?.reports || undefined,
    tickets: q.data?.tickets || undefined,
    verification: q.data?.verification || undefined,
    institutions: q.data?.institutions || undefined,
  };
}
