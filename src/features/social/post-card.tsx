"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Briefcase,
  Flag,
  Heart,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Play,
  Repeat2,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { SmartImage } from "@/components/shared/smart-image";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { CompactRaiseCard } from "@/components/shared/raise-card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ReportDialog } from "@/features/raises/components/raise-actions";
import { AuthorAvatar } from "./author-avatar";
import { useRequireAuth } from "./use-require-auth";
import { resolveAuthor } from "@/lib/people";
import { useDeletePost } from "./use-posts";
import { BACKEND } from "@/config/backend";
import { useRaise } from "@/features/raises/use-raises";
import { getOpportunity, opportunityTypeLabels } from "@/mocks/opportunities";
import { usePublicOpportunities } from "@/features/opportunities/use-db-opportunities";
import { getInstitution } from "@/mocks/institutions";
import { getCategory } from "@/mocks/categories";
import { useSocial } from "@/stores/social-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatDate, formatNumber, relative } from "@/lib/formatters";
import type { Post } from "@/types";
import { cn } from "@/lib/utils";

export function PostCard({
  post,
  showPinned,
  linkBody = true,
}: {
  post: Post;
  showPinned?: boolean;
  linkBody?: boolean;
}) {
  const self = useSession((s) => s.user);
  const author = resolveAuthor(post.author, self);
  const hydrated = useHydrated();
  const social = useSocial();
  const guard = useRequireAuth();
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false);
  const liked = hydrated && social.liked.includes(post.id);
  const reposted = hydrated && social.reposted.includes(post.id);
  const saved = hydrated && social.bookmarkedPosts.includes(post.id);
  const deletePost = useDeletePost();
  // Demo: posts written in this browser. BACKEND: the signed-in account's own posts (RLS enforces it too).
  const isLocal = BACKEND
    ? hydrated && self?.authSource === "supabase" && post.author.id === self.id
    : hydrated && social.localPosts.some((p) => p.id === post.id);
  const raise = useRaise(post.raiseId);
  // Only fetch the (shared, cached) opportunity list when this post actually embeds one.
  const dbOpps = usePublicOpportunities(!!post.opportunityId);
  const opp = !post.opportunityId
    ? undefined
    : BACKEND
      ? dbOpps.data?.find((o) => o.id === post.opportunityId)
      : getOpportunity(post.opportunityId);
  const oppOrg = opp ? (opp.org ?? getInstitution(opp.orgId)) : undefined;
  const cat = getCategory(post.categorySlug);
  if (!author) return null;

  const count = (base: number, on: boolean) => formatNumber(base + (on ? 1 : 0), true);

  return (
    <article className="rounded-3xl border bg-card p-4 sm:p-5" aria-labelledby={`post-${post.id}-author`}>
      {showPinned && post.pinned && (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Pin className="size-3.5" /> Pinned
        </p>
      )}
      <header className="flex items-start gap-3">
        <Link href={author.href} className="shrink-0" tabIndex={-1} aria-hidden>
          <AuthorAvatar author={author} className="size-11" />
        </Link>
        <div className="min-w-0 flex-1">
          <p id={`post-${post.id}-author`} className="flex items-center gap-1 text-[15px] leading-tight font-semibold">
            <Link href={author.href} className="truncate hover:underline">
              {author.name}
            </Link>
            {author.verified && <VerifiedBadge />}
            {author.type === "org" && (
              <span className="ml-1 rounded-full bg-secondary px-1.5 py-px text-[10px] font-medium text-muted-foreground">
                Organisation
              </span>
            )}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {author.headline} ·{" "}
            <time dateTime={post.date} title={formatDate(post.date, "d MMM yyyy, HH:mm")}>
              {relative(post.date)}
            </time>
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            className="-mt-1 -mr-1 inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
            aria-label="Post options"
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              onSelect={() => {
                void navigator.clipboard?.writeText(`${location.origin}/posts/${post.id}`);
                toast("Link copied");
              }}
            >
              <Link2 /> Copy link
            </DropdownMenuItem>
            {isLocal ? (
              <DropdownMenuItem
                onSelect={() => {
                  void deletePost(post);
                  if (!BACKEND) toast("Post deleted");
                }}
              >
                <Trash2 /> Delete post
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setReportOpen(true)}>
                <Flag /> Report post
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <ReportDialog
        kind="post"
        target={{ type: "post", id: post.id }}
        targetLabel={`${author.name}'s post`}
        trigger={null}
        open={reportOpen}
        onOpenChange={setReportOpen}
      />

      <div className="mt-3">
        {post.kind === "milestone" && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
            <Trophy className="size-3.5" /> Milestone
          </p>
        )}
        {linkBody ? (
          <Link
            href={`/posts/${post.id}`}
            className="block text-[15px] leading-relaxed whitespace-pre-line hover:opacity-90"
          >
            {post.body}
          </Link>
        ) : (
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{post.body}</p>
        )}
        {post.tags.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-x-2 text-sm text-info">
            {post.tags.map((t) => (
              <Link key={t} href={`/discover?tab=posts&q=${encodeURIComponent(t)}`} className="hover:underline">
                #{t}
              </Link>
            ))}
          </p>
        )}
      </div>

      {post.media && post.media.length > 0 && (
        <div className={cn("mt-3 grid gap-1.5 overflow-hidden rounded-2xl", post.media.length > 1 && "grid-cols-2")}>
          {post.media.slice(0, 4).map((m, i) => (
            <div
              key={i}
              className={cn("relative bg-secondary", post.media!.length > 1 ? "aspect-square" : "aspect-[16/10]")}
            >
              <SmartImage
                src={m}
                alt={`Image ${i + 1} from ${author.name}'s post`}
                fill
                sizes="(max-width:768px) 100vw, 600px"
              />
            </div>
          ))}
        </div>
      )}
      {post.video && (
        <button
          type="button"
          onClick={() => toast("Video playback is simulated in this demo")}
          className="relative mt-3 block aspect-video w-full cursor-pointer overflow-hidden rounded-2xl bg-secondary"
          aria-label={`Play video (${post.video.duration})`}
        >
          <SmartImage src={post.video.poster} alt="" fill sizes="(max-width:768px) 100vw, 600px" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-white/90 text-[#141414] shadow">
              <Play className="size-6 translate-x-0.5 fill-current" />
            </span>
          </span>
          <span className="absolute right-3 bottom-3 rounded-full bg-black/70 px-2 py-0.5 text-xs text-white tabular">
            {post.video.duration}
          </span>
        </button>
      )}
      {post.link && (
        <a
          href={post.link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex overflow-hidden rounded-2xl border hover:bg-secondary"
        >
          {post.link.image && (
            <div className="relative w-28 shrink-0 bg-secondary sm:w-36">
              <SmartImage src={post.link.image} alt="" fill sizes="144px" />
            </div>
          )}
          <div className="min-w-0 p-3">
            <p className="text-xs text-muted-foreground">{post.link.domain}</p>
            <p className="line-clamp-2 text-sm font-medium">{post.link.title}</p>
          </div>
        </a>
      )}
      {raise && (
        <div className="mt-3 rounded-2xl border p-1">
          <CompactRaiseCard raise={raise} />
        </div>
      )}
      {opp && (
        <Link
          href={`/opportunities/${opp.slug}`}
          className="mt-3 flex items-center gap-3 rounded-2xl border p-3 transition-colors hover:bg-secondary"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
            <Briefcase className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{opp.title}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {opportunityTypeLabels[opp.type]} · {oppOrg?.name} · closes {formatDate(opp.closesAt, "d MMM")}
            </span>
          </span>
        </Link>
      )}

      <footer className="mt-3 flex items-center justify-between gap-1 border-t pt-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-1">
          <ActionButton
            label={liked ? "Unlike" : "Like"}
            pressed={liked}
            onClick={() => guard("Sign in to like posts", () => social.toggleLike(post.id))}
          >
            <Heart className={cn("size-[18px]", liked && "fill-[#ef4444] text-[#ef4444]")} />
            <span className="tabular">{count(post.likes, liked)}</span>
          </ActionButton>
          <ActionButton label="Comments" onClick={() => router.push(`/posts/${post.id}#comments`)}>
            <MessageCircle className="size-[18px]" />
            <span className="tabular">{formatNumber(post.comments, true)}</span>
          </ActionButton>
          <ActionButton
            label={reposted ? "Undo repost" : "Repost"}
            pressed={reposted}
            onClick={() =>
              guard("Sign in to repost", () =>
                toast(social.toggleRepost(post.id) ? "Reposted to your followers" : "Repost removed"),
              )
            }
          >
            <Repeat2 className={cn("size-[18px]", reposted && "text-success")} />
            <span className="tabular">{count(post.reposts, reposted)}</span>
          </ActionButton>
        </div>
        <div className="flex items-center gap-1">
          {cat && (
            <Link
              href={`/discover?tab=posts&category=${cat.slug}`}
              className="hidden rounded-full px-2 py-1 text-xs hover:bg-secondary sm:inline"
            >
              {cat.name}
            </Link>
          )}
          <ActionButton
            label={saved ? "Remove bookmark" : "Bookmark"}
            pressed={saved}
            onClick={() =>
              guard("Sign in to bookmark posts", () =>
                toast(social.toggleBookmark(post.id) ? "Saved to bookmarks" : "Removed from bookmarks"),
              )
            }
          >
            <Bookmark className={cn("size-[18px]", saved && "fill-current text-foreground")} />
          </ActionButton>
        </div>
      </footer>
    </article>
  );
}

function ActionButton({
  children,
  label,
  pressed,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-secondary hover:text-foreground"
    >
      {children}
    </button>
  );
}
