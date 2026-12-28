import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchRaiseById, fetchRaiseBySlug } from "./raises";

/**
 * Server-side Raise reads (real-DB mode). Uses the visitor's cookie session, so creators can preview their
 * own pending Raise and admins can see the review queue — RLS decides what each person may read.
 * `cache` de-duplicates the lookup between generateMetadata and the page.
 */
export const getServerSupabase = cache(createSupabaseServerClient);

/** Before 0005_raises.sql has been run, the tables don't exist: treat that as "not found", not a crash. */
async function tolerateMissing<T>(p: Promise<T | null>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "PGRST205" || code === "42P01" || code === "PGRST200") return null;
    throw e;
  }
}
export const getRaiseBySlugServer = cache(async (slug: string) =>
  tolerateMissing(fetchRaiseBySlug(await getServerSupabase(), slug)),
);
export const getRaiseByIdServer = cache(async (id: string) =>
  tolerateMissing(fetchRaiseById(await getServerSupabase(), id)),
);

/** The signed-in user's own Raise (any status), or null if it isn't theirs. */
export const getOwnRaiseServer = cache(async (id: string) => {
  const sb = await getServerSupabase();
  const [{ data }, raise] = await Promise.all([sb.auth.getUser(), tolerateMissing(fetchRaiseById(sb, id))]);
  return raise && data.user && raise.creatorId === data.user.id ? raise : null;
});

/**
 * Cookie-less client for public pages (landing): only reads what anonymous visitors may see, so the page can
 * stay statically cached and revalidate on a timer.
 */
export function getPublicSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
