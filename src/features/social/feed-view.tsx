"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { PostCard } from "./post-card";
import { Composer } from "./composer";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { posts } from "@/mocks/posts";
import { categories } from "@/mocks/categories";
import { useSocial } from "@/stores/social-store";
import { useSaved } from "@/stores/saved-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { TODAY } from "@/lib/formatters";
import type { Post } from "@/types";
import { cn } from "@/lib/utils";

/** Simple, explainable ranking for "For You": engagement decayed by age. Not a real recommender. */
const score = (p: Post) => {
  const hours = Math.max(1, (+TODAY - +new Date(p.date)) / 3.6e6);
  return (p.likes + p.comments * 3 + p.reposts * 2) / Math.pow(hours + 2, 1.2);
};

export function FeedView() {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const localPosts = useSocial((s) => s.localPosts);
  const followingOrgs = useSocial((s) => s.followingOrgs);
  const reposted = useSocial((s) => s.reposted);
  const followingPeople = useSaved((s) => s.following);
  const [tab, setTab] = useState<"following" | "for-you">("for-you");
  const [category, setCategory] = useState<string | null>(null);

  const all = useMemo(() => [...(hydrated ? localPosts : []), ...posts], [hydrated, localPosts]);
  const signedIn = hydrated && !!user;
  const selfKey = [user?.creatorId, user?.id, user?.orgId].filter(Boolean).join(",");

  const list = useMemo(() => {
    let l: Post[];
    const selfIds = selfKey.split(",");
    if (tab === "following") {
      l = all
        .filter(
          (p) =>
            selfIds.includes(p.author.id) ||
            reposted.includes(p.id) ||
            (p.author.type === "person" ? followingPeople.includes(p.author.id) : followingOrgs.includes(p.author.id)),
        )
        .sort((a, b) => +new Date(b.date) - +new Date(a.date));
    } else {
      l = [...all].sort((a, b) => score(b) - score(a));
    }
    return category ? l.filter((p) => p.categorySlug === category) : l;
  }, [all, tab, category, followingOrgs, followingPeople, reposted, selfKey]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div role="tablist" aria-label="Feed" className="inline-flex rounded-full bg-secondary p-1">
          {(
            [
              ["for-you", "For You"],
              ["following", "Following"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                tab === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="hidden text-xs text-muted-foreground sm:block">
          {tab === "for-you" ? "Ranked by recent engagement (demo)" : "Newest first from people you follow"}
        </p>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Topics">
        <TopicChip active={!category} onClick={() => setCategory(null)}>
          All topics
        </TopicChip>
        {categories.map((c) => (
          <TopicChip key={c.slug} active={category === c.slug} onClick={() => setCategory(c.slug)}>
            {c.name}
          </TopicChip>
        ))}
      </div>

      <Composer />

      {tab === "following" && !signedIn ? (
        <EmptyState
          title="Follow people to build your feed"
          description="Sign in to see posts from people and organisations you follow."
          action={
            <Button asChild>
              <Link href="/sign-in?next=%2Ffeed">Sign in</Link>
            </Button>
          }
        />
      ) : list.length === 0 ? (
        <EmptyState
          title={category ? "Nothing in this topic yet" : "Your Following feed is quiet"}
          description={
            category
              ? "Try another topic or switch to For You."
              : "Follow creators and organisations to see their posts here."
          }
          action={
            <Button asChild variant="outline">
              <Link href="/discover">
                <Users /> Discover people
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {list.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
          <p className="py-6 text-center text-xs text-muted-foreground">You&apos;re all caught up · demo content</p>
        </div>
      )}
    </div>
  );
}

function TopicChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-8 shrink-0 cursor-pointer rounded-full border px-3 text-[13px] font-medium whitespace-nowrap transition-colors",
        active ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}
