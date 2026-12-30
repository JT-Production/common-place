import { cache } from "react";
import { getPublicSupabase } from "./raises-server";
import { fetchOpportunityBySlug, fetchOrgBySlug, fetchOrgOpportunities } from "./orgs";
import { toCreator, type PublicProfileRow } from "./profile-row";

/**
 * Server-side, cookie-less reads of public organisation data (detail pages, metadata, OG images, sitemap).
 * Drafts and unpublished items aren't visible anonymously — pages fall back to a client read for owners.
 */
async function tolerate<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    // Before 0007 runs (or if Supabase is briefly unreachable) treat it as "not found" rather than a 500.
    return fallback;
  }
}

export const getPublicOpportunityServer = cache((slug: string) =>
  tolerate(fetchOpportunityBySlug(getPublicSupabase(), slug), null),
);

export const getPublicOrgServer = cache((slug: string) => tolerate(fetchOrgBySlug(getPublicSupabase(), slug), null));

export const getOrgOpportunitiesServer = cache((orgId: string) =>
  tolerate(fetchOrgOpportunities(getPublicSupabase(), orgId), []),
);

export const getOrgFollowerCountServer = cache(async (orgId: string) => {
  const { count } = await getPublicSupabase()
    .from("org_follows")
    .select("org_id", { count: "exact", head: true })
    .eq("org_id", orgId);
  return count ?? 0;
});

/* Server-safe reads for link previews (social.ts is a client module and can't be called from the server). */

const PROFILE_COLS =
  "id, name, username, avatar_url, cover_url, headline, bio, location, country, interests, details, verification, follower_count, following_count, post_count, created_at";

export const getPublicProfileServer = cache(async (username: string) => {
  const { data } = await getPublicSupabase()
    .from("profiles")
    .select(PROFILE_COLS)
    .eq("username", username.toLowerCase())
    .eq("account_type", "individual")
    .neq("status", "suspended")
    .maybeSingle<PublicProfileRow>();
  return data ? toCreator(data) : null;
});

export const getPublicPostServer = cache(async (id: string) => {
  const { data } = await getPublicSupabase()
    .from("posts")
    .select("id, body, media, author:profiles!author_id(name, avatar_url)")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      body: string;
      media: string[] | null;
      author: { name: string; avatar_url: string | null } | null;
    }>();
  return data;
});
