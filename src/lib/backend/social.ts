"use client";
/**
 * Social data access (Phase 2, supabase/migrations/0004_social.sql). Rows are mapped to the app's existing
 * `Creator`, `Post`, `PostComment` and `AppNotification` types so the UI renders them unchanged.
 * Counters and notifications are maintained by database triggers; the browser never writes them.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareImage } from "@/lib/supabase/storage";
import type { AppNotification, AuthorProfile, Creator, Post, PostComment, User } from "@/types";

const AUTHOR = "id, name, username, avatar_url, headline, verification";
type AuthorRow = {
  id: string;
  name: string;
  username: string | null;
  avatar_url: string | null;
  headline: string | null;
  verification: string;
};

export type PublicProfileRow = AuthorRow & {
  cover_url: string | null;
  bio: string | null;
  location: string | null;
  country: string;
  interests: string[];
  details: NonNullable<User["profile"]>;
  follower_count: number | null;
  following_count: number | null;
  post_count: number | null;
  created_at: string;
};

type PostRow = {
  id: string;
  author_id: string;
  kind: Post["kind"];
  body: string;
  media: string[];
  link: Post["link"] | null;
  raise_id: string | null;
  opportunity_id: string | null;
  category_slug: string;
  tags: string[];
  like_count: number;
  comment_count: number;
  repost_count: number;
  created_at: string;
  author: AuthorRow | null;
};

type CommentRow = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  like_count: number;
  created_at: string;
  author: AuthorRow | null;
};

export const toAuthorProfile = (a: AuthorRow | null): AuthorProfile => ({
  name: a?.name || "Member",
  handle: a?.username ?? "",
  avatar: a?.avatar_url ?? "",
  verified: a?.verification === "verified",
  headline: a?.headline || "Member",
});

export function toCreator(r: PublicProfileRow): Creator {
  const d = r.details ?? {};
  return {
    id: r.id,
    name: r.name || "Member",
    username: r.username ?? "",
    avatar: r.avatar_url ?? "",
    cover: r.cover_url ?? "",
    headline: r.headline || "New to Commonplace",
    bio: r.bio ?? "",
    location: r.location || r.country || "",
    verified: r.verification === "verified",
    followers: r.follower_count ?? 0,
    following: r.following_count ?? 0,
    categories: d.categories ?? r.interests ?? [],
    links: [],
    joinedAt: r.created_at,
    skills: d.skills ?? [],
    socials: d.socials ?? [],
    portfolio: d.portfolio ?? [],
    privacy: d.privacy,
  };
}

/**
 * Seeded posts store counts *excluding* the viewer's own like/repost (the card adds 1 when pressed).
 * Database counts include it, so subtract the viewer's current state to keep the card's maths right.
 */
export function toPost(r: PostRow, viewer?: { liked: Set<string>; reposted: Set<string> }): Post {
  return {
    id: r.id,
    author: { type: "person", id: r.author_id, profile: toAuthorProfile(r.author) },
    kind: r.kind,
    body: r.body,
    media: r.media.length ? r.media : undefined,
    link: r.link ?? undefined,
    raiseId: r.raise_id ?? undefined,
    opportunityId: r.opportunity_id ?? undefined,
    categorySlug: r.category_slug,
    tags: r.tags,
    date: r.created_at,
    likes: Math.max(0, r.like_count - (viewer?.liked.has(r.id) ? 1 : 0)),
    comments: r.comment_count,
    reposts: Math.max(0, r.repost_count - (viewer?.reposted.has(r.id) ? 1 : 0)),
  };
}

const POST_SELECT = `*, author:profiles!author_id(${AUTHOR})`;

export type PostRowList = PostRow[];

export async function fetchPosts(
  sb: SupabaseClient,
  opts: { authorId?: string; ids?: string[]; limit?: number } = {},
): Promise<PostRow[]> {
  let q = sb
    .from("posts")
    .select(POST_SELECT)
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 100);
  if (opts.authorId) q = q.eq("author_id", opts.authorId);
  if (opts.ids) {
    if (!opts.ids.length) return [];
    q = q.in("id", opts.ids);
  }
  const { data, error } = await q;
  if (error) throw error;
  return data as unknown as PostRow[];
}

export async function fetchPost(sb: SupabaseClient, id: string): Promise<PostRow | null> {
  const { data, error } = await sb.from("posts").select(POST_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data as unknown as PostRow | null;
}

export type NewPost = {
  kind: Post["kind"];
  body: string;
  media?: string[];
  link?: Post["link"];
  raise_id?: string;
  category_slug: string;
  tags: string[];
};

export async function createPost(sb: SupabaseClient, uid: string, p: NewPost) {
  const { data, error } = await sb
    .from("posts")
    .insert({ ...p, author_id: uid, media: p.media ?? [], link: p.link ?? null, raise_id: p.raise_id ?? null })
    .select("id")
    .single<{ id: string }>();
  if (error) throw new Error(friendly(error.message));
  return data.id;
}

export async function deletePost(sb: SupabaseClient, post: Post) {
  const { error } = await sb.from("posts").delete().eq("id", post.id);
  if (error) throw new Error(friendly(error.message));
  // Best-effort: remove the post's images from Storage.
  const paths = (post.media ?? [])
    .map((u) => u.split("/storage/v1/object/public/post-media/")[1])
    .filter((x): x is string => !!x);
  if (paths.length) await sb.storage.from("post-media").remove(paths);
}

/** Resizes (max 1600px) and uploads an image to post-media/<uid>/…; returns its public URL. */
export async function uploadPostImage(sb: SupabaseClient, uid: string, file: File): Promise<string> {
  const blob = await prepareImage(file, { max: 1600, square: false });
  if (blob.size > 5 * 1024 * 1024) throw new Error("That image is too large (5MB max).");
  const ext =
    blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : blob.type === "image/gif" ? "gif" : "jpg";
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const bucket = sb.storage.from("post-media");
  const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (error) {
    if (/bucket not found/i.test(error.message))
      throw new Error("Image storage isn't set up yet. Run supabase/migrations/0004_social.sql.");
    throw new Error(error.message);
  }
  return bucket.getPublicUrl(path).data.publicUrl;
}

export async function fetchComments(sb: SupabaseClient, postId: string): Promise<PostComment[]> {
  const { data, error } = await sb
    .from("post_comments")
    .select(`*, author:profiles!author_id(${AUTHOR})`)
    .eq("post_id", postId)
    .order("created_at")
    .limit(500);
  if (error) throw error;
  return (data as unknown as CommentRow[]).map((c) => ({
    id: c.id,
    postId: c.post_id,
    authorId: c.author_id,
    body: c.body,
    date: c.created_at,
    likes: c.like_count,
    author: toAuthorProfile(c.author),
  }));
}

export async function addComment(sb: SupabaseClient, uid: string, postId: string, body: string) {
  const { error } = await sb.from("post_comments").insert({ post_id: postId, author_id: uid, body });
  if (error) throw new Error(friendly(error.message));
}

export async function deleteComment(sb: SupabaseClient, id: string) {
  const { error } = await sb.from("post_comments").delete().eq("id", id);
  if (error) throw new Error(friendly(error.message));
}

/* ───────────── Profiles ───────────── */

const PROFILE_SELECT =
  "id, name, username, avatar_url, cover_url, headline, bio, location, country, interests, details, verification, follower_count, following_count, post_count, created_at";

export async function fetchProfileByUsername(sb: SupabaseClient, username: string): Promise<Creator | null> {
  const { data, error } = await sb
    .from("profiles")
    .select(PROFILE_SELECT)
    .eq("username", username.toLowerCase())
    .eq("account_type", "individual")
    .neq("status", "suspended")
    .maybeSingle<PublicProfileRow>();
  if (error) throw error;
  return data ? toCreator(data) : null;
}

export async function fetchProfilesByIds(sb: SupabaseClient, ids: string[]): Promise<Creator[]> {
  if (!ids.length) return [];
  const { data, error } = await sb.from("profiles").select(PROFILE_SELECT).in("id", ids);
  if (error) throw error;
  return (data as PublicProfileRow[]).map(toCreator);
}

/** People directory: onboarded, active members, most-followed first. */
export async function fetchPeople(sb: SupabaseClient, limit = 60): Promise<Creator[]> {
  const { data, error } = await sb
    .from("profiles")
    .select(PROFILE_SELECT)
    .eq("onboarded", true)
    .eq("status", "active")
    .eq("account_type", "individual")
    .not("username", "is", null)
    .order("follower_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as PublicProfileRow[]).map(toCreator);
}

/**
 * Work feed (Home → Work): portfolio items from every active member, newest first. Portfolios live in
 * `profiles.details.portfolio`, so this reads profiles that have one. Fine for the MVP; move to a
 * `portfolio_items` table (with its own created_at index) once there are thousands of members.
 */
export async function fetchWorkFeed(sb: SupabaseClient, limit = 200): Promise<Creator[]> {
  const { data, error } = await sb
    .from("profiles")
    .select(PROFILE_SELECT)
    .eq("status", "active")
    .not("username", "is", null)
    .not("details->portfolio", "is", null)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as PublicProfileRow[]).map(toCreator);
}

/* ───────────── Notifications ───────────── */

type NotificationRow = {
  id: string;
  type: AppNotification["type"];
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export async function fetchNotifications(sb: SupabaseClient) {
  const { data, error } = await sb
    .from("notifications")
    .select("id, type, title, body, href, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as NotificationRow[]).map((n) => ({
    id: n.id,
    type: n.type ?? "social",
    title: n.title,
    body: n.body,
    date: n.created_at,
    href: n.href ?? undefined,
    read: !!n.read_at,
  }));
}

export async function markNotificationsRead(sb: SupabaseClient, ids: string[] | "all") {
  let q = sb.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (ids !== "all") q = q.in("id", ids);
  const { error } = await q;
  if (error) throw error;
}

/* ───────────── Reports ───────────── */

export async function reportContent(
  sb: SupabaseClient,
  uid: string,
  targetType: "post" | "comment" | "profile",
  targetId: string,
  reason: string,
  details?: string,
) {
  const { error } = await sb
    .from("content_reports")
    .insert({ reporter_id: uid, target_type: targetType, target_id: targetId, reason, details: details ?? null });
  if (error) throw new Error(friendly(error.message));
}

function friendly(message: string) {
  if (/row-level security/i.test(message))
    return "You can't do that right now. Your session may have expired, or the account is restricted.";
  if (/check constraint/i.test(message)) return "That's too long or empty.";
  if (/relation .* does not exist|Could not find the table/i.test(message))
    return "The social tables aren't set up yet. Run supabase/migrations/0004_social.sql.";
  return message;
}
