"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FollowButton } from "@/features/creators/follow-button";
import { CreatorInline } from "@/components/shared/creator-avatar";
import { usePeople } from "./use-people";
import { useSaved } from "@/stores/saved-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { BACKEND } from "@/config/backend";

const DEMO_PICKS = ["c2", "c5", "c8", "c9"];

/** Feed sidebar: a few people you don't follow yet (most-followed members first in BACKEND). */
export function PeopleToFollow() {
  const { people } = usePeople();
  const hydrated = useHydrated();
  const following = useSaved((s) => s.following);
  const me = useSession((s) => s.user?.id);
  const list = BACKEND
    ? people.filter((c) => c.id !== me && !(hydrated && following.includes(c.id))).slice(0, 4)
    : people.filter((c) => DEMO_PICKS.includes(c.id));
  if (BACKEND && list.length === 0) return null;
  return (
    <section className="rounded-3xl border bg-card p-5">
      <h2 className="font-sans text-sm font-semibold tracking-normal">People to follow</h2>
      <ul className="mt-3 space-y-3">
        {list.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2">
            <CreatorInline creator={c} subtitle={c.headline} />
            <FollowButton creatorId={c.id} name={c.name} className="h-8 shrink-0 px-3 text-xs" />
          </li>
        ))}
      </ul>
      <Link
        href="/discover?tab=people"
        className="mt-4 inline-flex items-center gap-1 text-xs font-medium hover:underline"
      >
        Discover more people <ArrowRight className="size-3.5" />
      </Link>
    </section>
  );
}
