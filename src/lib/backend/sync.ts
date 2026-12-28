"use client";
/**
 * Keeps the per-user interaction lists (saved opportunities, follows, likes, reposts, bookmarks, comment likes)
 * in step with Supabase when BACKEND is on. The zustand stores stay the UI's source of truth: on sign-in they're
 * loaded from the database, and each toggle is written back (rolled back with a message if the write fails).
 */
import { toast } from "sonner";
import { BACKEND, isUuid } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/stores/session-store";
import { useSaved } from "@/stores/saved-store";
import { useSocial } from "@/stores/social-store";
import { useOpportunities } from "@/stores/opportunity-store";

export type ToggleKind =
  "saveOpportunity" | "followPerson" | "followOrg" | "like" | "repost" | "bookmark" | "likeComment" | "saveRaise";

const TABLES: Record<ToggleKind, { table: string; owner: string; target: string; uuidTarget: boolean }> = {
  saveOpportunity: { table: "saved_opportunities", owner: "user_id", target: "opportunity_id", uuidTarget: false },
  followPerson: { table: "follows", owner: "follower_id", target: "followee_id", uuidTarget: true },
  followOrg: { table: "org_follows", owner: "user_id", target: "org_id", uuidTarget: false },
  like: { table: "post_likes", owner: "user_id", target: "post_id", uuidTarget: true },
  repost: { table: "post_reposts", owner: "user_id", target: "post_id", uuidTarget: true },
  bookmark: { table: "bookmarks", owner: "user_id", target: "post_id", uuidTarget: true },
  likeComment: { table: "comment_likes", owner: "user_id", target: "comment_id", uuidTarget: true },
  saveRaise: { table: "raise_saves", owner: "user_id", target: "raise_id", uuidTarget: true },
};

function backendUser() {
  const u = useSession.getState().user;
  return BACKEND && u?.authSource === "supabase" ? u : null;
}

/** Listeners (e.g. TanStack Query invalidation) told after a successful write. */
const listeners = new Set<(kind: ToggleKind, id: string) => void>();
export const onToggleSynced = (fn: (kind: ToggleKind, id: string) => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/**
 * Writes one toggle. `revert` undoes the optimistic local change if the write fails.
 * Seeded demo ids (e.g. "c3") can't be stored against UUID columns, so those stay local.
 */
export function persistToggle(kind: ToggleKind, id: string, on: boolean, revert: () => void) {
  const user = backendUser();
  const sb = getSupabase();
  const t = TABLES[kind];
  if (!user || !sb || (t.uuidTarget && !isUuid(id))) return;
  void (async () => {
    const res = on
      ? await sb.from(t.table).insert({ [t.owner]: user.id, [t.target]: id } as never)
      : await sb.from(t.table).delete().eq(t.owner, user.id).eq(t.target, id);
    // Already saved/followed (double click, other tab) isn't an error.
    if (res.error && res.error.code !== "23505") {
      revert();
      toast.error("Couldn't save that", {
        description:
          res.error.code === "42P01" || res.error.code === "PGRST205"
            ? "The database tables aren't set up yet (see docs/phase-1-2-setup.md)."
            : res.error.message,
      });
      return;
    }
    listeners.forEach((fn) => fn(kind, id));
  })();
}

async function ids(table: string, owner: string, target: string, uid: string): Promise<string[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from(table).select(target).eq(owner, uid).limit(2000);
  if (error) return null; // table missing (migration not run yet) → leave local state as is
  return (data as unknown as Record<string, string>[]).map((r) => r[target]!);
}

let loadedFor: string | null = null;

/** Replace local interaction lists with the signed-in user's rows (or clear them when signed out). */
export async function loadUserState() {
  const user = backendUser();
  if (!user) {
    loadedFor = null;
    useOpportunities.setState({ saved: [] });
    useSaved.setState({ following: [], ids: [] });
    useSocial.setState({ liked: [], reposted: [], bookmarkedPosts: [], followingOrgs: [], likedComments: [] });
    return;
  }
  if (loadedFor === user.id) return;
  loadedFor = user.id;
  const [saved, following, orgs, liked, reposted, bookmarks, likedComments, savedRaises] = await Promise.all(
    (Object.keys(TABLES) as ToggleKind[]).map((k) => ids(TABLES[k].table, TABLES[k].owner, TABLES[k].target, user.id)),
  );
  if (useSession.getState().user?.id !== user.id) return; // signed out meanwhile
  if (saved) useOpportunities.setState({ saved });
  if (following) useSaved.setState({ following });
  // Phase 3: saved Raises live in raise_saves (before 0005 runs, fall back to none rather than demo ids).
  useSaved.setState({ ids: savedRaises ?? [] });
  useSocial.setState((s) => ({
    followingOrgs: orgs ?? s.followingOrgs,
    liked: liked ?? s.liked,
    reposted: reposted ?? s.reposted,
    bookmarkedPosts: bookmarks ?? s.bookmarkedPosts,
    likedComments: likedComments ?? s.likedComments,
  }));
  listeners.forEach((fn) => fn("like", "*"));
}

/** Called once after stores rehydrate: load now, and again whenever the signed-in account changes. */
export function startUserStateSync() {
  if (!BACKEND) return () => undefined;
  void loadUserState();
  return useSession.subscribe((s, prev) => {
    if (s.user?.id !== prev.user?.id) void loadUserState();
  });
}
