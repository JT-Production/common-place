"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Award, Briefcase, CalendarDays, ExternalLink, Flag, Lock, MapPin, Pencil, Plus, Sparkles } from "lucide-react";
import { SmartImage } from "@/components/shared/smart-image";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { RaiseCard } from "@/components/shared/raise-card";
import { EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FollowButton } from "@/features/creators/follow-button";
import { PostCard } from "@/features/social/post-card";
import { ReportDialog, ShareButton } from "@/features/raises/components/raise-actions";
import { SocialLinks, TrustLegend } from "./social-links";
import { getCategory } from "@/mocks/categories";
import { postsByPerson } from "@/mocks/posts";
import { raises } from "@/mocks/raises";
import { getSupporter } from "@/mocks/supporters";
import { getBadge } from "@/mocks/badges";
import { raisesService } from "@/services/raises.service";
import { useCreatorRaises } from "@/features/raises/use-raises";
import type { RaiseWithCreator } from "@/services/types";
import { useSocial } from "@/stores/social-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatters";
import type { Creator } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { BACKEND, isUuid } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { fetchProfilesByIds } from "@/lib/backend/social";
import { useAuthorPosts } from "@/features/social/use-posts";
import { useSaved } from "@/stores/saved-store";
import { Icon } from "@/components/shared/icon";
import { StarChip, StarRadarCard } from "@/features/stars/star-radar";

const noopSubscribe = () => () => {};
/** Behance-style public profile (PD §2): identity, portfolio, posts, Raises and recognition. */
export function ProfileView({ creator, isOwner = false }: { creator: Creator; isOwner?: boolean }) {
  const hydrated = useHydrated();
  const localPosts = useSocial((s) => s.localPosts);
  // `?tab=work` (from Home → Work) opens on that tab. Read via useSyncExternalStore so the server render
  // ("posts") and hydration agree, then the URL value applies.
  const urlTab = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get("tab"),
    () => null,
  );
  const [picked, setTab] = useState<string | null>(null);
  const tab = picked ?? (urlTab === "work" ? "work" : "posts");
  const privacy = creator.privacy ?? {};

  // Real accounts: posts and follower counts come from Supabase.
  const live = BACKEND && isUuid(creator.id);
  const livePosts = useAuthorPosts(creator.id, live);
  const counts = useLiveCounts(creator.id, live);
  // Phase 3: real members' Raises come from the database (owners also see their in-review ones).
  const liveRaises = useCreatorRaises(live ? creator.id : undefined, isOwner).raises;
  const followingNow = useSaved((s) => s.following.includes(creator.id)) && hydrated;

  const own = hydrated ? localPosts.filter((p) => p.author.type === "person" && p.author.id === creator.id) : [];
  const seeded = live ? [] : postsByPerson(creator.id);
  const pinned = seeded.find((p) => p.id === creator.pinnedPostId);
  const postList = live
    ? livePosts.posts
    : [...(pinned ? [pinned] : []), ...own, ...seeded.filter((p) => p.id !== creator.pinnedPostId)];
  const followers = live && counts ? counts.followersExcludingMe + (followingNow ? 1 : 0) : creator.followers;
  const followingCount = live && counts ? counts.following : (creator.following ?? 0);

  const theirRaises: RaiseWithCreator[] = (
    live ? liveRaises : raises.filter((r) => r.creatorId === creator.id).map(raisesService.withCreator)
  ).filter((r) => r.status !== "draft" && r.status !== "rejected" && r.status !== "cancelled");
  const visibleRaises = theirRaises.filter((r) => isOwner || r.status !== "pending");
  const active = visibleRaises.filter((r) => r.status === "active");
  const past = visibleRaises.filter((r) => r.status !== "active" && r.status !== "pending");
  const funded = theirRaises.filter((r) => r.status === "completed");
  const supporter = getSupporter(creator.id);
  const showSupported = privacy.showSupported !== false && !!supporter;
  const showFunding = privacy.showFundingSummary !== false;
  const portfolio = [...(creator.portfolio ?? [])].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="overflow-hidden rounded-[28px] border bg-card">
        <div className="relative h-36 bg-gradient-to-br from-sky to-lime-soft sm:h-52">
          {creator.cover && (
            <SmartImage src={creator.cover} alt="" fill priority sizes="(max-width:1280px) 100vw, 1240px" />
          )}
        </div>
        <div className="px-5 pb-6 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Avatar
              src={creator.avatar || undefined}
              name={creator.name}
              className="-mt-12 size-24 ring-4 ring-card sm:-mt-14 sm:size-28"
            />
            <div className="flex flex-wrap items-center gap-2 pt-3">
              {isOwner ? (
                <Button asChild pill variant="outline">
                  <Link href="/profile/edit">
                    <Pencil /> Edit profile
                  </Link>
                </Button>
              ) : (
                <FollowButton creatorId={creator.id} name={creator.name} />
              )}
              <ShareButton title={creator.name} className="size-10 rounded-full" />
            </div>
          </div>
          <div className="mt-4">
            <h1 className="flex items-center gap-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              {creator.name} {creator.verified && <VerifiedBadge className="[&_svg]:size-5" />}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted-foreground">@{creator.username}</p>
              {live && <StarChip userId={creator.id} />}
            </div>
            <p className="mt-2 text-[15px] font-medium">{creator.headline}</p>
            {creator.bio && (
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{creator.bio}</p>
            )}
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {creator.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" /> {creator.location}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-4" /> Joined {formatDate(creator.joinedAt, "MMM yyyy")}
              </span>
            </p>
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {[
                ["Followers", followers],
                ["Following", followingCount],
                ["Posts", postList.length],
                ["Raises", visibleRaises.length],
              ].map(([k, v]) => (
                <div key={k as string} className="flex items-baseline gap-1.5">
                  <dd className="font-semibold tabular">{formatNumber(v as number, true)}</dd>
                  <dt className="text-muted-foreground">{k}</dt>
                </div>
              ))}
            </dl>
            {(creator.skills?.length ?? 0) > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Skills">
                {creator.skills!.map((s) => (
                  <li key={s}>
                    <Link
                      href={`/discover?tab=people&skill=${encodeURIComponent(s)}`}
                      className="inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-medium hover:bg-accent"
                    >
                      {s}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {(creator.socials?.length ?? 0) > 0 && (
              <div className="mt-4 space-y-2">
                <SocialLinks links={creator.socials!} />
                <TrustLegend />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Content */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Tabs value={tab} onValueChange={setTab} className="min-w-0">
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <TabsList>
              <TabsTrigger value="posts">Posts</TabsTrigger>
              <TabsTrigger value="work">Work</TabsTrigger>
              <TabsTrigger value="raises">Raises</TabsTrigger>
              {(showSupported || isOwner) && <TabsTrigger value="supported">Supported</TabsTrigger>}
            </TabsList>
          </div>

          <TabsContent value="posts" className="space-y-4">
            {live && livePosts.error ? (
              <EmptyState title="Couldn't load posts" description={livePosts.error} />
            ) : postList.length === 0 ? (
              <EmptyState
                title="No posts yet"
                description={isOwner ? "Share your first post from the feed." : `${creator.name} hasn't posted yet.`}
                action={
                  isOwner && (
                    <Button asChild variant="outline">
                      <Link href="/feed">Go to feed</Link>
                    </Button>
                  )
                }
              />
            ) : (
              postList.map((p) => <PostCard key={p.id} post={p} showPinned={p.id === creator.pinnedPostId} />)
            )}
          </TabsContent>

          <TabsContent value="work">
            {portfolio.length === 0 ? (
              <EmptyState
                title="No portfolio work yet"
                description={
                  isOwner ? "Show projects, photos, films or designs you're proud of." : "Nothing featured yet."
                }
                action={
                  isOwner && (
                    <Button asChild variant="lime">
                      <Link href="/profile/edit#work">
                        <Plus /> Add work
                      </Link>
                    </Button>
                  )
                }
              />
            ) : (
              <>
                {isOwner && (
                  <div className="mb-4 flex justify-end">
                    <Button asChild variant="outline" size="sm">
                      <Link href="/profile/edit#work">
                        <Plus /> Add or edit work
                      </Link>
                    </Button>
                  </div>
                )}
                <ul className="grid gap-4 sm:grid-cols-2">
                  {portfolio.map((w) => (
                    <li key={w.id} className="overflow-hidden rounded-3xl border bg-card">
                      <div className="relative aspect-[4/3] bg-secondary">
                        {w.cover && (
                          <SmartImage
                            src={w.cover}
                            alt=""
                            fill
                            sizes="(max-width:640px) 100vw, 400px"
                            className="object-cover"
                          />
                        )}
                        {!w.cover && <div className="absolute inset-0 bg-gradient-to-br from-sky to-lime-soft" />}
                        {w.featured && (
                          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-lavender px-2.5 py-1 text-[11px] font-semibold text-[#141414]">
                            <Sparkles className="size-3" /> Featured
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-muted-foreground capitalize">
                          {w.kind} · {w.year}
                        </p>
                        <h3 className="mt-0.5 font-sans text-[15px] font-semibold tracking-normal">{w.title}</h3>
                        {w.description && <p className="mt-1 text-sm text-muted-foreground">{w.description}</p>}
                        {w.link && (
                          <a
                            href={w.link}
                            target="_blank"
                            rel="noopener noreferrer nofollow ugc"
                            className="mt-2 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
                          >
                            View project <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </TabsContent>

          <TabsContent value="raises" className="space-y-6">
            {visibleRaises.length === 0 ? (
              <EmptyState
                title="No Raises"
                description={
                  isOwner ? "Start a Raise when you need specific equipment, materials or services." : "No Raises yet."
                }
                action={
                  isOwner && (
                    <Button asChild variant="lime">
                      <Link href="/create-raise">Start a Raise</Link>
                    </Button>
                  )
                }
              />
            ) : (
              <>
                {active.length > 0 && (
                  <section>
                    <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">Active</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {active.map((r) => (
                        <RaiseCard key={r.id} raise={r} />
                      ))}
                    </div>
                  </section>
                )}
                {past.length > 0 && (
                  <section>
                    <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">Completed & closed</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {past.map((r) => (
                        <RaiseCard key={r.id} raise={r} />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </TabsContent>

          {(showSupported || isOwner) && (
            <TabsContent value="supported">
              {!supporter ? (
                <EmptyState
                  title="Nothing supported yet"
                  description="Raises you contribute to can appear here if you choose."
                />
              ) : (
                <div className="space-y-4">
                  {privacy.showSupported === false && (
                    <p className="flex items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm">
                      <Lock className="size-4" /> Only you can see this tab. Change it in Edit profile → Privacy.
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Supported{" "}
                    <span className="font-semibold text-foreground tabular">{supporter.creatorsSupported}</span>{" "}
                    creators across{" "}
                    <span className="font-semibold text-foreground tabular">{supporter.raisesSupported}</span> Raises.
                    Amounts are never shown here.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {supporter.supportedRaiseIds
                      .map((id) => raisesService.getByIdSync(id))
                      .filter((r) => r && r.status !== "draft")
                      .map((r) => (
                        <RaiseCard key={r!.id} raise={r!} />
                      ))}
                  </div>
                </div>
              )}
            </TabsContent>
          )}
        </Tabs>

        <aside className="space-y-4">
          {live && <StarRadarCard userId={creator.id} name={creator.name} isOwner={isOwner} />}
          {showFunding && funded.length > 0 && (
            <section className="rounded-3xl bg-lavender-soft p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Funding summary</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Raises funded</dt>
                  <dd className="text-xl font-semibold tabular">{funded.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Supporters</dt>
                  <dd className="text-xl font-semibold tabular">
                    {formatNumber(funded.reduce((a, r) => a + r.contributors, 0))}
                  </dd>
                </div>
                {funded.length > 0 && (
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">Collected for funded Raises</dt>
                    <dd className="text-xl font-semibold tabular">
                      {Array.from(new Set(funded.map((r) => r.currency)))
                        .map((cur) =>
                          formatMoney(
                            funded.filter((r) => r.currency === cur).reduce((a, r) => a + r.raised, 0),
                            cur,
                          ),
                        )
                        .join(" + ")}
                    </dd>
                  </div>
                )}
              </dl>
              <p className="mt-3 text-[11px] text-muted-foreground">
                From completed payment records (simulated). The creator controls whether this is public.
              </p>
            </section>
          )}
          {(creator.collaborations?.length ?? 0) > 0 && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal">
                <Briefcase className="size-4" /> Collaborations
              </h2>
              <ul className="mt-3 space-y-3">
                {creator.collaborations!.map((c) => (
                  <li key={c.title} className="text-sm">
                    <p className="font-medium">{c.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.org} · {c.year}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(creator.achievements?.length ?? 0) > 0 && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal">
                <Award className="size-4" /> Achievements
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm">
                {creator.achievements!.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </section>
          )}
          {supporter && privacy.onLeaderboard !== false && supporter.badges.length > 0 && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Community badges</h2>
              <ul className="mt-3 space-y-2">
                {supporter.badges.map((b) => {
                  const badge = getBadge(b);
                  return (
                    badge && (
                      <li key={b} className="flex items-center gap-2.5 text-sm">
                        <span className="flex size-8 items-center justify-center rounded-xl bg-lime-soft">
                          <Icon name={badge.icon} className="size-4" />
                        </span>
                        <span>
                          <span className="block font-medium">{badge.label}</span>
                          <span className="block text-xs text-muted-foreground">{badge.description}</span>
                        </span>
                      </li>
                    )
                  );
                })}
              </ul>
            </section>
          )}
          {creator.categories.length > 0 && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Interests</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {creator.categories.map((c) => (
                  <Link
                    key={c}
                    href={`/discover?tab=people&category=${c}`}
                    className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-secondary"
                  >
                    {getCategory(c)?.name ?? c}
                  </Link>
                ))}
              </div>
            </section>
          )}
          {!isOwner && (
            <div className="px-2">
              <ReportDialog
                kind="user"
                target={{ type: "profile", id: creator.id }}
                targetLabel={creator.name}
                trigger={
                  <button className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                    <Flag className="size-3.5" /> Report profile
                  </button>
                }
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Live follower/following counts. Followers exclude the viewer (added back from the follow button's state). */
function useLiveCounts(id: string, enabled: boolean) {
  const q = useQuery({
    queryKey: ["profile", "counts", id],
    queryFn: async () => {
      const [p] = await fetchProfilesByIds(getSupabase()!, [id]);
      const meFollowing = useSaved.getState().following.includes(id);
      return p
        ? { followersExcludingMe: Math.max(0, p.followers - (meFollowing ? 1 : 0)), following: p.following ?? 0 }
        : null;
    },
    enabled,
  });
  return q.data ?? null;
}
