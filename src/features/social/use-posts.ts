"use client";
/**
 * Posts + comments for both modes. Demo: seeded mocks + posts written in this browser.
 * BACKEND: Supabase only (`posts`, `post_comments`) — demo people/posts aren't mixed into a real network.
 */
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import * as social from "@/lib/backend/social";
import { commentsFor, getPost, posts as seededPosts } from "@/mocks/posts";
import { useSocial } from "@/stores/social-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import type { Post, PostComment } from "@/types";

/** True when the signed-in account is a real (Supabase) one and the backend is on. */
export function useLiveUser() {
  return useSession((s) => (BACKEND && s.user?.authSource === "supabase" ? s.user : null));
}

/**
 * Database counts include the viewer's own like/repost, but the card adds 1 when "pressed". Subtract using the
 * like state *at fetch time*, so a fresh toggle shows +1 instantly and the refetch then agrees.
 */
const viewerSnapshot = () => {
  const s = useSocial.getState();
  return { liked: new Set(s.liked), reposted: new Set(s.reposted) };
};
const mapRows = (rows: social.PostRowList) => {
  const v = viewerSnapshot();
  return rows.map((r) => social.toPost(r, v));
};

function useMapped(rows: Post[] | undefined) {
  return useMemo(() => rows ?? [], [rows]);
}

/** Every post the feed can rank (newest 100 in BACKEND). */
export function useAllPosts(): { posts: Post[]; ready: boolean; error: Error | null } {
  const hydrated = useHydrated();
  const localPosts = useSocial((s) => s.localPosts);
  const q = useQuery({
    queryKey: ["posts", "feed"],
    queryFn: async () => mapRows(await social.fetchPosts(getSupabase()!, { limit: 100 })),
    enabled: BACKEND,
    staleTime: 20_000,
  });
  const mapped = useMapped(q.data);
  const demo = useMemo(() => [...(hydrated ? localPosts : []), ...seededPosts], [hydrated, localPosts]);
  return BACKEND
    ? { posts: mapped, ready: q.isFetched, error: q.error as Error | null }
    : { posts: demo, ready: true, error: null };
}

/** A person's posts (profile page). `authorId` is a profile UUID in BACKEND, a creator id in demo. */
export function useAuthorPosts(authorId: string | undefined, enabled = true) {
  const q = useQuery({
    queryKey: ["posts", "author", authorId],
    queryFn: async () => mapRows(await social.fetchPosts(getSupabase()!, { authorId, limit: 50 })),
    enabled: BACKEND && !!authorId && enabled,
  });
  return { posts: useMapped(q.data), ready: q.isFetched, error: q.error ? (q.error as Error).message : null };
}

/** Bookmarked posts, in bookmark order (BACKEND). */
export function usePostsByIds(ids: string[]) {
  const key = ids.join(",");
  const q = useQuery({
    queryKey: ["posts", "ids", key],
    queryFn: async () => mapRows(await social.fetchPosts(getSupabase()!, { ids })),
    enabled: BACKEND && ids.length > 0,
  });
  const mapped = useMapped(q.data);
  return useMemo(() => {
    const byId = new Map(mapped.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is Post => !!p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapped, key]);
}

export function usePost(id: string): { post: Post | undefined; loading: boolean } {
  const hydrated = useHydrated();
  const local = useSocial((s) => s.localPosts.find((p) => p.id === id));
  const q = useQuery({
    queryKey: ["posts", "one", id],
    queryFn: async () => {
      const row = await social.fetchPost(getSupabase()!, id);
      return row ? mapRows([row])[0]! : null;
    },
    enabled: BACKEND,
  });
  if (BACKEND) return { post: q.data ?? undefined, loading: !q.isFetched };
  return { post: getPost(id) ?? (hydrated ? local : undefined), loading: !hydrated };
}

export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, files }: { input: social.NewPost; files: File[] }) => {
      const sb = getSupabase();
      const uid = useSession.getState().user?.id;
      if (!sb || !uid) throw new Error("Sign in to post.");
      const media = await Promise.all(files.map((f) => social.uploadPostImage(sb, uid, f)));
      return social.createPost(sb, uid, { ...input, media: [...(input.media ?? []), ...media] });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["posts"] }),
  });
}

export function useDeletePost() {
  const qc = useQueryClient();
  const removeLocal = useSocial((s) => s.removePost);
  return async (post: Post) => {
    if (!BACKEND) return removeLocal(post.id);
    try {
      await social.deletePost(getSupabase()!, post);
      toast("Post deleted");
      qc.removeQueries({ queryKey: ["posts", "one", post.id] });
      void qc.invalidateQueries({ queryKey: ["posts"] });
    } catch (e) {
      toast.error("Couldn't delete the post", { description: e instanceof Error ? e.message : String(e) });
    }
  };
}

/* ───────────── Comments ───────────── */

export function useComments(postId: string) {
  const hydrated = useHydrated();
  const local = useSocial((s) => s.localComments);
  const addLocal = useSocial((s) => s.addComment);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["comments", postId],
    queryFn: async () => {
      const rows = await social.fetchComments(getSupabase()!, postId);
      const liked = new Set(useSocial.getState().likedComments);
      return rows.map((c) => ({ ...c, likes: Math.max(0, c.likes - (liked.has(c.id) ? 1 : 0)) }));
    },
    enabled: BACKEND,
  });

  const list: PostComment[] = BACKEND
    ? (q.data ?? [])
    : [...commentsFor(postId), ...(hydrated ? local.filter((c) => c.postId === postId) : [])];

  const add = async (c: PostComment) => {
    if (!BACKEND) {
      addLocal(c);
      toast("Comment added (simulated)");
      return true;
    }
    try {
      await social.addComment(getSupabase()!, c.authorId, postId, c.body);
      void qc.invalidateQueries({ queryKey: ["comments", postId] });
      void qc.invalidateQueries({ queryKey: ["posts"] });
      return true;
    } catch (e) {
      toast.error("Couldn't post your comment", { description: e instanceof Error ? e.message : String(e) });
      return false;
    }
  };

  const remove = async (id: string) => {
    try {
      await social.deleteComment(getSupabase()!, id);
      void qc.invalidateQueries({ queryKey: ["comments", postId] });
      void qc.invalidateQueries({ queryKey: ["posts"] });
    } catch (e) {
      toast.error("Couldn't delete the comment", { description: e instanceof Error ? e.message : String(e) });
    }
  };

  return { list, add, remove, loading: BACKEND && !q.isFetched };
}
