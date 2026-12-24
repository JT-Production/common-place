"use client";
/**
 * Local social state for the demo (PD §3): likes, reposts, bookmarks, org follows,
 * comments and posts written in this browser. Maps 1:1 to future tables:
 * post_likes, post_reposts, bookmarks, follows (target_type = org), post_comments, posts.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistToggle, type ToggleKind } from "@/lib/backend/sync";
import type { Post, PostComment } from "@/types";

type SocialState = {
  liked: string[];
  reposted: string[];
  bookmarkedPosts: string[];
  followingOrgs: string[];
  likedComments: string[];
  localComments: PostComment[];
  localPosts: Post[];
  toggleLike: (postId: string) => boolean;
  toggleRepost: (postId: string) => boolean;
  toggleBookmark: (postId: string) => boolean;
  toggleFollowOrg: (orgId: string) => boolean;
  toggleCommentLike: (commentId: string) => boolean;
  addComment: (c: PostComment) => void;
  addPost: (p: Post) => void;
  removePost: (id: string) => void;
};

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
type ListKey = "liked" | "reposted" | "bookmarkedPosts" | "followingOrgs" | "likedComments";

export const useSocial = create<SocialState>()(
  persist(
    (set, get) => {
      /** Optimistic toggle + database write (when BACKEND is on), rolled back if the write fails. */
      const toggle = (key: ListKey, kind: ToggleKind, id: string) => {
        set({ [key]: flip(get()[key], id) } as Pick<SocialState, ListKey>);
        const on = get()[key].includes(id);
        persistToggle(kind, id, on, () => set({ [key]: flip(get()[key], id) } as Pick<SocialState, ListKey>));
        return on;
      };
      return {
        liked: ["p1", "p4"],
        reposted: [],
        bookmarkedPosts: ["p5", "p9"],
        followingOrgs: ["o1", "o2"],
        likedComments: [],
        localComments: [],
        localPosts: [],
        toggleLike: (id) => toggle("liked", "like", id),
        toggleRepost: (id) => toggle("reposted", "repost", id),
        toggleBookmark: (id) => toggle("bookmarkedPosts", "bookmark", id),
        toggleFollowOrg: (id) => toggle("followingOrgs", "followOrg", id),
        toggleCommentLike: (id) => toggle("likedComments", "likeComment", id),
        addComment: (c) => set((s) => ({ localComments: [...s.localComments, c] })),
        addPost: (p) => set((s) => ({ localPosts: [p, ...s.localPosts] })),
        removePost: (id) => set((s) => ({ localPosts: s.localPosts.filter((p) => p.id !== id) })),
      };
    },
    { name: "cp-social", skipHydration: true },
  ),
);

export const emptySocial = {
  liked: [],
  reposted: [],
  bookmarkedPosts: [],
  followingOrgs: [],
  likedComments: [],
  localComments: [],
  localPosts: [],
};
