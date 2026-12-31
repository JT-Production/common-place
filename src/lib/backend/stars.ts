import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Star Radar (0008). The database is the source of truth: stars are awarded by triggers after an action is saved,
 * capped per day / week / lifetime, and reversed when the action is undone. The browser only reads.
 */

export type StarCategoryKey = "profile" | "posting" | "community" | "raises" | "consistency";
export const STAR_CATEGORY_ORDER: StarCategoryKey[] = ["profile", "posting", "community", "raises", "consistency"];

export type StarCategory = { key: StarCategoryKey; label: string; full_at: number; sort: number };
export type StarRule = {
  activity: string;
  label: string;
  description: string;
  category: StarCategoryKey;
  points: number;
  daily_cap: number | null;
  weekly_cap: number | null;
  lifetime_cap: number | null;
  enabled: boolean;
  sort: number;
  updated_at: string;
};
export type StarLevel = { level: number; name: string; min_points: number };
export type StarConfig = { rules: StarRule[]; levels: StarLevel[]; categories: StarCategory[] };
export type StarTotals = {
  score: number;
  breakdown: Partial<Record<StarCategoryKey, number>>;
  updated_at: string | null;
};
export type StarEvent = {
  id: number;
  activity: string;
  source_key: string;
  points: number;
  created_at: string;
  reversed_at: string | null;
  reversed_reason: string | null;
};

const ok = <T>(r: { data: T | null; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

export async function fetchStarConfig(sb: SupabaseClient): Promise<StarConfig> {
  const [rules, levels, categories] = await Promise.all([
    sb.from("star_rules").select("*").order("sort"),
    sb.from("star_levels").select("*").order("level"),
    sb.from("star_categories").select("*").order("sort"),
  ]);
  return {
    rules: ok<StarRule[]>(rules),
    levels: ok<StarLevel[]>(levels),
    categories: ok<StarCategory[]>(categories),
  };
}

export async function fetchStarTotals(sb: SupabaseClient, userId: string): Promise<StarTotals> {
  const r = ok<StarTotals | null>(
    await sb.from("star_totals").select("score, breakdown, updated_at").eq("user_id", userId).maybeSingle(),
  );
  return r ?? { score: 0, breakdown: {}, updated_at: null };
}

/** The member's own history (RLS: only they and admins can read it). */
export async function fetchStarEvents(sb: SupabaseClient, userId: string, limit = 8): Promise<StarEvent[]> {
  return ok<StarEvent[]>(
    await sb
      .from("star_events")
      .select("id, activity, source_key, points, created_at, reversed_at, reversed_reason")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
  );
}

/** Active-time heartbeat. The server ignores beats under 50s apart; never throws. */
export async function sendStarHeartbeat(sb: SupabaseClient): Promise<{ credited?: boolean } | null> {
  try {
    const { data } = await sb.rpc("star_heartbeat");
    return data as { credited?: boolean } | null;
  } catch {
    return null;
  }
}

export type LevelInfo = {
  level: number;
  name: string;
  min: number;
  next: StarLevel | null;
  /** 0–1 progress from this level's threshold to the next one (1 at the top level). */
  progress: number;
  toNext: number;
};

export function levelFor(score: number, levels: StarLevel[]): LevelInfo {
  const sorted = [...levels].sort((a, b) => a.min_points - b.min_points);
  const fallback: StarLevel = { level: 1, name: "Spark", min_points: 0 };
  let cur = sorted[0] ?? fallback;
  for (const l of sorted) if (score >= l.min_points) cur = l;
  const next = sorted.find((l) => l.min_points > cur.min_points) ?? null;
  const span = next ? next.min_points - cur.min_points : 1;
  return {
    level: cur.level,
    name: cur.name,
    min: cur.min_points,
    next,
    progress: next ? Math.min(1, Math.max(0, (score - cur.min_points) / span)) : 1,
    toNext: next ? Math.max(0, next.min_points - score) : 0,
  };
}

/** Radar values 0–1 per axis, in display order. */
export function radarValues(totals: StarTotals, categories: StarCategory[]) {
  const byKey = new Map(categories.map((c) => [c.key, c]));
  return STAR_CATEGORY_ORDER.map((key) => {
    const c = byKey.get(key);
    const pts = totals.breakdown[key] ?? 0;
    return { key, label: c?.label ?? key, points: pts, value: c ? Math.min(1, pts / Math.max(1, c.full_at)) : 0 };
  });
}

/** "Up to 3 a day · 20 in total" */
export function capText(r: Pick<StarRule, "daily_cap" | "weekly_cap" | "lifetime_cap">) {
  const parts: string[] = [];
  if (r.lifetime_cap === 1) return "Once";
  if (r.daily_cap != null) parts.push(r.daily_cap === 1 ? "Once a day" : `Up to ${r.daily_cap} a day`);
  if (r.weekly_cap != null) parts.push(r.weekly_cap === 1 ? "once a week" : `${r.weekly_cap} a week`);
  if (r.lifetime_cap != null) parts.push(`${r.lifetime_cap} in total`);
  const s = parts.join(" · ");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "No limit";
}

/* ───────────── Admin ───────────── */

export async function adminUpdateStarRule(
  sb: SupabaseClient,
  r: Pick<StarRule, "activity" | "points" | "daily_cap" | "weekly_cap" | "lifetime_cap" | "enabled">,
) {
  ok(
    await sb.rpc("admin_update_star_rule", {
      act: r.activity,
      pts: r.points,
      dcap: r.daily_cap,
      wcap: r.weekly_cap,
      lcap: r.lifetime_cap,
      en: r.enabled,
    }),
  );
}

export async function adminUpdateStarLevel(sb: SupabaseClient, l: StarLevel) {
  ok(await sb.rpc("admin_update_star_level", { lvl: l.level, nm: l.name, minp: l.min_points }));
}

export async function adminUpdateStarCategory(sb: SupabaseClient, key: StarCategoryKey, fullAt: number) {
  ok(await sb.rpc("admin_update_star_category", { cat: key, full_at_points: fullAt }));
}

export async function adminReverseStarEvent(sb: SupabaseClient, id: number, reason: string) {
  ok(await sb.rpc("admin_reverse_star_event", { eid: id, why: reason }));
}

export type StarTopRow = {
  user_id: string;
  name: string;
  username: string | null;
  avatar_url: string | null;
  points: number;
  events: number;
  score: number;
};
export async function adminStarTop(sb: SupabaseClient, days = 7): Promise<StarTopRow[]> {
  return ok<StarTopRow[]>(await sb.rpc("admin_star_top", { days }));
}

export function starErrorMessage(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  if (/Admins only/i.test(m)) return "Only admins can change star settings.";
  return m;
}
