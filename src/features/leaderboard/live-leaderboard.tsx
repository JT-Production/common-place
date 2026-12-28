"use client";
/**
 * Real-DB leaderboard (Phase 3): ranked by how many Raises a person has backed, from succeeded contributions
 * only (`supporter_leaderboard()` — counts, never amounts; anonymous gifts excluded). Contributions open in
 * Phase 4, so until then this shows an empty state.
 */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSupabase } from "@/lib/supabase/client";
import { fetchSupporterLeaderboard } from "@/lib/backend/raises";
import { fetchProfilesByIds } from "@/lib/backend/social";
import { cn } from "@/lib/utils";

export function LiveLeaderboard() {
  const q = useQuery({
    queryKey: ["leaderboard", "supporters"],
    queryFn: async () => {
      const sb = getSupabase()!;
      const rows = await fetchSupporterLeaderboard(sb, 50);
      const people = await fetchProfilesByIds(
        sb,
        rows.map((r) => r.user_id),
      );
      const byId = new Map(people.map((p) => [p.id, p]));
      return rows.map((r) => ({ ...r, person: byId.get(r.user_id) })).filter((r) => r.person);
    },
    staleTime: 60_000,
  });

  if (q.isLoading)
    return (
      <section className="min-w-0 space-y-3" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-2xl" />
        ))}
      </section>
    );

  const rows = q.data ?? [];
  if (q.error || rows.length === 0)
    return (
      <section className="flex min-w-0 flex-col items-center rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-lime-soft">
          <Trophy className="size-5" />
        </span>
        <h2 className="mt-4 font-sans text-base font-semibold tracking-normal">
          The leaderboard opens with contributions
        </h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Supporters are ranked by how many Raises they back — never by amount. Contributions open soon; until then,
          save the Raises you want to back.
        </p>
        <Button asChild className="mt-5" variant="outline">
          <Link href="/raises">Explore Raises</Link>
        </Button>
      </section>
    );

  return (
    <section className="min-w-0">
      <ol className="divide-y rounded-3xl border bg-card">
        {rows.map((r, i) => (
          <li key={r.user_id} className="flex items-center gap-3 px-4 py-3">
            <span
              className={cn("w-7 text-sm font-semibold tabular", i < 3 ? "text-foreground" : "text-muted-foreground")}
            >
              #{i + 1}
            </span>
            <Avatar src={r.person!.avatar} name={r.person!.name} className="size-9" />
            <div className="min-w-0 flex-1">
              {r.person!.username ? (
                <Link href={`/u/${r.person!.username}`} className="block truncate text-sm font-medium hover:underline">
                  {r.person!.name}
                </Link>
              ) : (
                <span className="block truncate text-sm font-medium">{r.person!.name}</span>
              )}
              <span className="block truncate text-xs text-muted-foreground">{r.person!.headline}</span>
            </div>
            <span className="text-right text-sm tabular">
              <span className="font-semibold">{r.raises_backed}</span>{" "}
              <span className="text-muted-foreground">{Number(r.raises_backed) === 1 ? "Raise" : "Raises"}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
