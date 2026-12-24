"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ProfileView } from "./profile-view";
import { NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSupabase } from "@/lib/supabase/client";
import { fetchProfileByUsername } from "@/lib/backend/social";
import { useSession } from "@/stores/session-store";

/** /u/[username] for real accounts: loads the profile from Supabase (public columns only, via RLS). */
export function LiveProfile({ username }: { username: string }) {
  const me = useSession((s) => s.user);
  const q = useQuery({
    queryKey: ["profile", "username", username.toLowerCase()],
    queryFn: () => fetchProfileByUsername(getSupabase()!, username),
  });
  if (!q.isFetched) return <Skeleton className="h-72 w-full rounded-[28px]" />;
  if (!q.data)
    return (
      <NoResults
        title="Profile not found"
        description={
          q.error ? `Couldn't load it: ${(q.error as Error).message}` : `There's no one called @${username}.`
        }
        action={
          <Button asChild variant="outline">
            <Link href="/discover?tab=people">Discover people</Link>
          </Button>
        }
      />
    );
  return <ProfileView creator={q.data} isOwner={me?.authSource === "supabase" && me.id === q.data.id} />;
}
