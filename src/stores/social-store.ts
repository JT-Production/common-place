"use client";
/**
 * Local social state for the demo (PD §3): likes, reposts, bookmarks, org follows,
 * comments and posts written in this browser. Maps 1:1 to future tables:
 * post_likes, post_reposts, bookmarks, follows (target_type = org), post_comments, posts.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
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

export const useSocial = create<SocialState>()(
  persist(
    (set, get) => ({
      liked: ["p1", "p4"],
      reposted: [],
      bookmarkedPosts: ["p5", "p9"],
      followingOrgs: ["o1", "o2"],
      likedComments: [],
      localComments: [],
      localPosts: [],
      toggleLike: (id) => {
        set({ liked: flip(get().liked, id) });
        return get().liked.includes(id);
      },
      toggleRepost: (id) => {
        set({ reposted: flip(get().reposted, id) });
        return get().reposted.includes(id);
      },
      toggleBookmark: (id) => {
        set({ bookmarkedPosts: flip(get().bookmarkedPosts, id) });
        return get().bookmarkedPosts.includes(id);
      },
      toggleFollowOrg: (id) => {
        set({ followingOrgs: flip(get().followingOrgs, id) });
        return get().followingOrgs.includes(id);
      },
      toggleCommentLike: (id) => {
        set({ likedComments: flip(get().likedComments, id) });
        return get().likedComments.includes(id);
      },
      addComment: (c) => set((s) => ({ localComments: [...s.localComments, c] })),
      addPost: (p) => set((s) => ({ localPosts: [p, ...s.localPosts] })),
      removePost: (id) => set((s) => ({ localPosts: s.localPosts.filter((p) => p.id !== id) })),
    }),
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
