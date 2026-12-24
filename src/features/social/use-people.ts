"use client";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BACKEND, isUuid } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { fetchPeople, fetchProfilesByIds } from "@/lib/backend/social";
import { creators } from "@/mocks/creators";
import type { Creator } from "@/types";

/** The people directory: seeded creators in the demo, real onboarded members in BACKEND. */
export function usePeople(): { people: Creator[]; ready: boolean } {
  const q = useQuery({
    queryKey: ["profile", "directory"],
    queryFn: () => fetchPeople(getSupabase()!),
    enabled: BACKEND,
    staleTime: 60_000,
  });
  return BACKEND ? { people: q.data ?? [], ready: q.isFetched } : { people: creators, ready: true };
}

/** Specific people (e.g. everyone you follow), in the given order. */
export function usePeopleByIds(ids: string[]): Creator[] {
  const uuids = BACKEND ? ids.filter(isUuid) : [];
  const key = uuids.join(",");
  const q = useQuery({
    queryKey: ["profile", "ids", key],
    queryFn: () => fetchProfilesByIds(getSupabase()!, uuids),
    enabled: BACKEND && uuids.length > 0,
  });
  return useMemo(() => {
    if (!BACKEND) return creators.filter((c) => ids.includes(c.id));
    const byId = new Map((q.data ?? []).map((c) => [c.id, c]));
    return uuids.map((id) => byId.get(id)).filter((c): c is Creator => !!c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, key, ids]);
}
