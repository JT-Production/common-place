"use client";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { fetchWorkFeed } from "@/lib/backend/social";
import { creators as seededCreators } from "@/mocks/creators";
import { profileForUser } from "@/lib/people";
import { useSession } from "@/stores/session-store";
import type { Creator, PortfolioItem } from "@/types";

export type WorkEntry = PortfolioItem & {
  author: Pick<Creator, "id" | "name" | "username" | "avatar" | "headline" | "verified" | "categories">;
};

const when = (w: PortfolioItem) => w.createdAt ?? `${w.year}-01-01T00:00:00Z`;

/** Flatten portfolios into one list, newest first (featured first on ties). */
export function toWorkEntries(people: Creator[]): WorkEntry[] {
  return people
    .flatMap((c) =>
      (c.portfolio ?? []).map((w) => ({
        ...w,
        author: {
          id: c.id,
          name: c.name,
          username: c.username,
          avatar: c.avatar,
          headline: c.headline,
          verified: c.verified,
          categories: c.categories,
        },
      })),
    )
    .sort((a, b) => when(b).localeCompare(when(a)) || Number(!!b.featured) - Number(!!a.featured));
}

/** Home → Work: real members' portfolios (BACKEND) or the seeded creators plus the demo user (demo mode). */
export function useWorkFeed() {
  const user = useSession((s) => s.user);
  const q = useQuery({
    queryKey: ["work-feed"],
    queryFn: () => fetchWorkFeed(getSupabase()!),
    enabled: BACKEND,
  });
  const demoSelf = !BACKEND && user && !user.creatorId && user.accountType !== "institution" ? user : null;
  const demoKey = demoSelf ? JSON.stringify(demoSelf.profile?.portfolio ?? []) : "";
  const entries = useMemo(() => {
    if (BACKEND) return toWorkEntries(q.data ?? []);
    const people = demoSelf ? [...seededCreators, profileForUser(demoSelf)] : seededCreators;
    return toWorkEntries(people);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- demoKey stands in for the demo user's portfolio
  }, [q.data, demoKey]);
  return {
    entries,
    ready: !BACKEND || q.isFetched,
    error: q.error ? (q.error as Error).message : null,
  };
}
