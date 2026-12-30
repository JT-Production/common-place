"use client";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/headers";
import { RaiseGrid } from "@/components/shared/raise-grid";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/features/social/post-card";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import { useResolveFeedItem } from "@/features/opportunities/use-feed";
import { OrgCard } from "@/features/opportunities/org-card";
import { CreatorCard } from "@/features/creators/creator-card";
import { useMyData } from "@/features/dashboard/use-my-data";
import { useHydrated } from "@/hooks/use-hydrated";
import { useSocial } from "@/stores/social-store";
import { useSaved } from "@/stores/saved-store";
import { useOpportunities } from "@/stores/opportunity-store";
import { posts } from "@/mocks/posts";
import { usePostsByIds } from "@/features/social/use-posts";
import { usePeopleByIds } from "@/features/social/use-people";
import { BACKEND, isUuid } from "@/config/backend";
import { institutions } from "@/mocks/institutions";
import { usePublicOrgs } from "@/features/opportunities/use-db-opportunities";

const TABS = ["posts", "raises", "opportunities", "following"] as const;

export default function SavedPage() {
  return (
    <Suspense>
      <Saved />
    </Suspense>
  );
}

function Saved() {
  const { saved } = useMyData();
  const hydrated = useHydrated();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = TABS.includes(params.get("tab") as (typeof TABS)[number]) ? params.get("tab")! : "posts";
  const bookmarked = useSocial((s) => s.bookmarkedPosts);
  const localPosts = useSocial((s) => s.localPosts);
  const followingOrgs = useSocial((s) => s.followingOrgs);
  const followingPeople = useSaved((s) => s.following);
  const savedOpps = useOpportunities((s) => s.saved);
  const resolve = useResolveFeedItem();
  const livePosts = usePostsByIds(BACKEND ? bookmarked.filter(isUuid) : []);
  const people = usePeopleByIds(followingPeople);
  const dbOrgs = usePublicOrgs(followingOrgs.length > 0);
  if (!hydrated) return null;

  const postList = BACKEND ? livePosts : [...localPosts, ...posts].filter((p) => bookmarked.includes(p.id));
  const opps = savedOpps.map(resolve).filter((o) => !!o);
  const orgs = (BACKEND ? (dbOrgs.data ?? []) : institutions).filter((o) => followingOrgs.includes(o.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved"
        description={
          BACKEND
            ? "Your bookmarks, saved opportunities and follows."
            : "Bookmarks and follows. Stored in this browser for the demo."
        }
      />
      <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList>
            <TabsTrigger value="posts">Posts · {postList.length}</TabsTrigger>
            <TabsTrigger value="raises">Raises · {saved.length}</TabsTrigger>
            <TabsTrigger value="opportunities">Opportunities · {opps.length}</TabsTrigger>
            <TabsTrigger value="following">Following · {people.length + orgs.length}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="posts" className="mx-auto max-w-[640px] space-y-4">
          {postList.length ? (
            postList.map((p) => <PostCard key={p.id} post={p} />)
          ) : (
            <EmptyState
              title="No bookmarked posts"
              description="Tap the bookmark on any post to keep it here."
              action={
                <Button asChild>
                  <Link href="/feed">Go to feed</Link>
                </Button>
              }
            />
          )}
        </TabsContent>
        <TabsContent value="raises">
          {saved.length ? (
            <RaiseGrid raises={saved} />
          ) : (
            <EmptyState
              title="Nothing saved yet"
              description="Tap the heart on any Raise to keep it here."
              action={
                <Button asChild>
                  <Link href="/raises">Browse Raises</Link>
                </Button>
              }
            />
          )}
        </TabsContent>
        <TabsContent value="opportunities">
          {opps.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {opps.map((o) => (
                <OpportunityCard key={o.id} item={o} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No saved opportunities"
              action={
                <Button asChild>
                  <Link href="/opportunities">Browse opportunities</Link>
                </Button>
              }
            />
          )}
        </TabsContent>
        <TabsContent value="following" className="space-y-8">
          {people.length + orgs.length === 0 && (
            <EmptyState
              title="You're not following anyone yet"
              action={
                <Button asChild>
                  <Link href="/discover">Discover people</Link>
                </Button>
              }
            />
          )}
          {people.length > 0 && (
            <section>
              <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">People</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {people.map((c) => (
                  <CreatorCard key={c.id} creator={c} />
                ))}
              </div>
            </section>
          )}
          {orgs.length > 0 && (
            <section>
              <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">Organisations</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {orgs.map((o) => (
                  <OrgCard key={o.id} org={o} />
                ))}
              </div>
            </section>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
