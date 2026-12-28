/**
 * Profile row → app `Creator`. Plain module (no "use client") so both server pages and client
 * components can use it. Re-exported from social.ts.
 */
import type { Creator, User } from "@/types";

export const AUTHOR = "id, name, username, avatar_url, headline, verification";
export type AuthorRow = {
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
