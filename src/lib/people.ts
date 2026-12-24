/**
 * Resolves people and organisations into a common "author" shape for the feed,
 * comments and search. Swap the lookups for Supabase queries later.
 */
import { creators, getCreator } from "@/mocks/creators";
import { getInstitution } from "@/mocks/institutions";
import type { Creator, Post, SocialPlatform, User } from "@/types";

/** The session user's own profile: their seeded creator record, or one built from onboarding answers. */
export function profileForUser(user: User): Creator {
  const seeded = user.creatorId ? getCreator(user.creatorId) : undefined;
  if (seeded) return { ...seeded, name: user.name, username: user.username, ...user.profile };
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    avatar: user.avatar,
    cover: "",
    headline: user.headline ?? "New to Commonplace",
    bio: user.bio ?? "",
    location: user.location ?? user.country ?? "",
    verified: user.verification === "verified",
    followers: 0,
    following: 0,
    categories: user.interests ?? [],
    links: [],
    joinedAt: user.joinedAt,
    skills: [],
    socials: [],
    portfolio: [],
    ...user.profile,
  };
}

export type Author = {
  type: "person" | "org";
  id: string;
  name: string;
  handle: string;
  avatar: string;
  href: string;
  verified: boolean;
  headline: string;
};

/** `self` lets posts written by a new local account (no seeded profile) still resolve. */
export function resolveAuthor(author: Post["author"], self?: User | null): Author | null {
  if (author.type === "org") {
    const o = getInstitution(author.id);
    if (!o) return null;
    return {
      type: "org",
      id: o.id,
      name: o.name,
      handle: o.slug,
      avatar: o.logo,
      href: `/org/${o.slug}`,
      verified: o.verification === "verified",
      headline: o.tagline,
    };
  }
  if (author.profile)
    return {
      type: "person",
      id: author.id,
      name: author.profile.name,
      handle: author.profile.handle,
      avatar: author.profile.avatar,
      href: author.profile.handle ? `/u/${author.profile.handle}` : "#",
      verified: author.profile.verified,
      headline: author.profile.headline,
    };
  const c = getCreator(author.id) ?? (self && author.id === self.id ? profileForUser(self) : undefined);
  if (!c) return null;
  return {
    type: "person",
    id: c.id,
    name: c.name,
    handle: c.username,
    avatar: c.avatar,
    href: `/u/${c.username}`,
    verified: c.verified,
    headline: c.headline,
  };
}

export const getCreatorByUsername = (u: string) => creators.find((c) => c.username === u);

export const socialLabels: Record<SocialPlatform, string> = {
  x: "X",
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  facebook: "Facebook",
  website: "Website",
  other: "Link",
};
