/**
 * Raises data access (Phase 3, supabase/migrations/0005_raises.sql).
 *
 * Rows are mapped to the app's existing `Raise` / `RaiseWithCreator` types so the UI renders them unchanged.
 * Works with both the browser client and the cookie-based server client.
 *
 * Rules enforced by the database (not here): only the creator edits drafts; status changes go through
 * `submit_raise` / `review_raise` / `request_raise_extension` / `decide_raise_extension`; totals are derived
 * from succeeded contributions and can't be written by the browser.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Paginated, RaiseQuery, RaiseWithCreator } from "@/services/types";
import type { Creator, Raise, RaiseStatus } from "@/types";
import type { RaiseDraft } from "@/features/raises/schemas";
import { toCreator, type PublicProfileRow } from "./profile-row";

export const RAISE_MEDIA_BUCKET = "raise-media";
export const RAISE_EVIDENCE_BUCKET = "raise-evidence";
export const PUBLIC_STATUSES: RaiseStatus[] = ["active", "completed", "unsuccessful"];

const PROFILE =
  "id, name, username, avatar_url, cover_url, headline, verification, bio, location, country, interests, details, follower_count, following_count, post_count, created_at";
const RAISE_SELECT = `*, creator:profiles!creator_id(${PROFILE}),
  media:raise_media(path, sort), breakdown:raise_breakdown(label, amount_minor, spec, sort),
  updates:raise_updates(id, title, body, created_at),
  extension:raise_extensions(id, new_deadline, reason, status),
  evidence:raise_evidence(id, kind, name, path)`;
/** Lighter select for cards and lists. */
const CARD_SELECT = `*, creator:profiles!creator_id(${PROFILE}), media:raise_media(path, sort)`;

type One<T> = T | T[] | null;
const one = <T>(v: One<T> | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export type RaiseRow = {
  id: string;
  creator_id: string;
  slug: string;
  title: string;
  excerpt: string;
  story: string;
  category_slug: string;
  tags: string[];
  location: string;
  currency: "USD";
  goal_minor: number;
  funding_model: Raise["fundingModel"];
  flexible_outcome: string | null;
  deadline: string | null;
  need_summary: string;
  substitutions: string | null;
  status: RaiseStatus;
  reject_reason: string | null;
  featured: boolean;
  raised_minor: number;
  contributor_count: number;
  original_deadline: string | null;
  submitted_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  creator?: One<PublicProfileRow>;
  media?: { path: string; sort: number }[];
  breakdown?: { label: string; amount_minor: number; spec: string | null; sort: number }[];
  updates?: { id: string; title: string; body: string; created_at: string }[];
  extension?: One<{ id: string; new_deadline: string; reason: string; status: "pending" | "approved" | "declined" }>;
  evidence?: { id: string; kind: "image" | "document" | "quote"; name: string; path: string | null }[];
};

/** Extra fields the DB knows that the mock type doesn't. */
export type LiveRaise = RaiseWithCreator & {
  rejectReason?: string;
  submittedAt?: string;
  publishedAt?: string;
  originalDeadline?: string;
  extensionId?: string;
  mediaPaths: string[];
  evidenceItems: { id: string; kind: "image" | "document" | "quote"; name: string; path: string | null }[];
};

const toMajor = (minor: number) => Number(minor) / 100;
const toMinor = (major: number) => Math.round(Number(major) * 100);

export function raiseMediaUrl(path: string) {
  if (/^https?:\/\//.test(path) || path.startsWith("/") || path.startsWith("data:")) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${RAISE_MEDIA_BUCKET}/${path}`;
}

const placeholderCreator = (id: string): Creator => ({
  id,
  name: "Member",
  username: "",
  avatar: "",
  cover: "",
  headline: "",
  bio: "",
  location: "",
  verified: false,
  followers: 0,
  following: 0,
  categories: [],
  links: [],
  joinedAt: new Date(0).toISOString(),
  skills: [],
  socials: [],
  portfolio: [],
});

export function toRaise(r: RaiseRow): LiveRaise {
  const media = [...(r.media ?? [])].sort((a, b) => a.sort - b.sort).map((m) => m.path);
  const gallery = media.map(raiseMediaUrl);
  const ext = one(r.extension);
  const creatorRow = one(r.creator);
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    story: r.story
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
    categorySlug: r.category_slug,
    tags: r.tags ?? [],
    creatorId: r.creator_id,
    currency: r.currency,
    goal: toMajor(r.goal_minor),
    raised: toMajor(r.raised_minor),
    contributors: r.contributor_count,
    createdAt: r.published_at ?? r.submitted_at ?? r.created_at,
    deadline: r.deadline ?? "",
    fundingModel: r.funding_model,
    flexibleOutcome: r.flexible_outcome ?? undefined,
    need: { summary: r.need_summary, substitutions: r.substitutions ?? undefined },
    evidence: (r.evidence ?? []).map((e) => ({ name: e.name, kind: e.kind })),
    extensionRequest: ext ? { newDeadline: ext.new_deadline, reason: ext.reason, status: ext.status } : undefined,
    extensionId: ext?.id,
    image: gallery[0] ?? "",
    gallery,
    mediaPaths: media,
    evidenceItems: r.evidence ?? [],
    status: r.status,
    featured: r.featured,
    breakdown: [...(r.breakdown ?? [])]
      .sort((a, b) => a.sort - b.sort)
      .map((b) => ({ label: b.label, amount: toMajor(b.amount_minor), spec: b.spec ?? undefined })),
    updates: [...(r.updates ?? [])]
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
      .map((u) => ({ id: u.id, title: u.title, body: u.body, date: u.created_at })),
    location: r.location,
    rejectReason: r.reject_reason ?? undefined,
    submittedAt: r.submitted_at ?? undefined,
    publishedAt: r.published_at ?? undefined,
    originalDeadline: r.original_deadline ?? undefined,
    creator: creatorRow ? toCreator(creatorRow) : placeholderCreator(r.creator_id),
  };
}

/** Turns a Postgres/PostgREST error into a message a person can act on. */
export function raiseErrorMessage(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/relation .*raises.* does not exist|could not find the table/i.test(m))
    return "Raises aren't set up yet. Run supabase/migrations/0005_raises.sql in the Supabase SQL editor.";
  if (/bucket not found/i.test(m)) return "Raise storage isn't set up yet. Run 0005_raises.sql in the SQL editor.";
  if (/jwt|not authenticated/i.test(m)) return "Your session expired. Sign in again.";
  if (/row-level security|permission denied/i.test(m)) return "You can't change this Raise right now.";
  return m;
}

/* ───────────── Public reads ───────────── */

const momentum = (r: Raise) => r.contributors / Math.max(1, (Date.now() - +new Date(r.createdAt)) / 86400000);

export async function fetchRaises(sb: SupabaseClient, query: RaiseQuery = {}): Promise<Paginated<LiveRaise>> {
  const { q, category, sort = "trending", status = "active", page = 1, pageSize = 9 } = query;
  let req = sb.from("raises").select(CARD_SELECT, { count: "exact" });
  req = status === "all" ? req.in("status", PUBLIC_STATUSES) : req.eq("status", status);
  if (category) req = req.eq("category_slug", category);
  if (q?.trim()) {
    const needle = q.trim().replace(/[%,()]/g, " ");
    req = req.or(`title.ilike.%${needle}%,excerpt.ilike.%${needle}%,location.ilike.%${needle}%`);
  }
  // Server-side order for the simple sorts; "trending" and "close-to-goal" are ranked on the page.
  if (sort === "newest") req = req.order("published_at", { ascending: false, nullsFirst: false });
  else if (sort === "most-funded") req = req.order("raised_minor", { ascending: false });
  else if (sort === "ending-soon") req = req.order("deadline", { ascending: true });
  else req = req.order("published_at", { ascending: false, nullsFirst: false });
  const ranked = sort === "trending" || sort === "close-to-goal";
  req = ranked ? req.limit(500) : req.range((page - 1) * pageSize, page * pageSize - 1);
  const { data, error, count } = await req;
  if (error) throw error;
  let items = (data as RaiseRow[]).map(toRaise);
  const total = count ?? items.length;
  if (ranked) {
    items.sort((a, b) =>
      sort === "close-to-goal" ? b.raised / (b.goal || 1) - a.raised / (a.goal || 1) : momentum(b) - momentum(a),
    );
    items = items.slice((page - 1) * pageSize, page * pageSize);
  }
  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function fetchRaiseBySlug(sb: SupabaseClient, slug: string) {
  const { data, error } = await sb.from("raises").select(RAISE_SELECT).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? toRaise(data as RaiseRow) : null;
}

export async function fetchRaiseById(sb: SupabaseClient, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await sb.from("raises").select(RAISE_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toRaise(data as RaiseRow) : null;
}

export async function fetchRaisesByIds(sb: SupabaseClient, ids: string[]) {
  const valid = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!valid.length) return [];
  const { data, error } = await sb.from("raises").select(CARD_SELECT).in("id", valid);
  if (error) throw error;
  return (data as RaiseRow[]).map(toRaise);
}

/** A creator's public Raises; pass `includePrivate` for the owner's own view (RLS still applies). */
export async function fetchRaisesByCreator(sb: SupabaseClient, creatorId: string, includePrivate = false) {
  let req = sb.from("raises").select(CARD_SELECT).eq("creator_id", creatorId);
  if (!includePrivate) req = req.in("status", PUBLIC_STATUSES);
  const { data, error } = await req.order("created_at", { ascending: false });
  if (error) throw error;
  return (data as RaiseRow[]).map(toRaise);
}

export async function fetchFeaturedRaises(sb: SupabaseClient, n = 6) {
  const { data, error } = await sb
    .from("raises")
    .select(CARD_SELECT)
    .eq("status", "active")
    .order("featured", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(n);
  if (error) throw error;
  return (data as RaiseRow[]).map(toRaise);
}

export async function fetchRelatedRaises(sb: SupabaseClient, raise: Raise, n = 3) {
  const { data, error } = await sb
    .from("raises")
    .select(CARD_SELECT)
    .eq("status", "active")
    .neq("id", raise.id)
    .order("published_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data as RaiseRow[])
    .map(toRaise)
    .sort((a, b) => Number(b.categorySlug === raise.categorySlug) - Number(a.categorySlug === raise.categorySlug))
    .slice(0, n);
}

export async function searchRaises(sb: SupabaseClient, q: string, n = 5) {
  if (!q.trim()) return [];
  return (await fetchRaises(sb, { q, sort: "newest", status: "all", pageSize: n })).items;
}

/* ───────────── Creator: drafts, uploads, submit ───────────── */

type DraftInput = Partial<RaiseDraft> & { images?: string[] };

/** Fields the browser may write (see column grants in 0005). */
function draftColumns(d: DraftInput) {
  const cols: Record<string, unknown> = {};
  if (d.title !== undefined) cols.title = d.title.slice(0, 80);
  if (d.excerpt !== undefined) cols.excerpt = d.excerpt.slice(0, 160);
  if (d.story !== undefined) cols.story = d.story;
  if (d.categorySlug !== undefined) cols.category_slug = d.categorySlug;
  if (d.location !== undefined) cols.location = d.location.slice(0, 120);
  if (d.goal !== undefined) cols.goal_minor = Math.max(0, toMinor(Number(d.goal) || 0));
  if (d.fundingModel !== undefined) cols.funding_model = d.fundingModel;
  if (d.flexibleOutcome !== undefined) cols.flexible_outcome = d.flexibleOutcome || null;
  if (d.deadline !== undefined) cols.deadline = d.deadline || null;
  if (d.needSummary !== undefined) cols.need_summary = d.needSummary;
  if (d.substitutions !== undefined) cols.substitutions = d.substitutions || null;
  return cols;
}

/**
 * Creates or updates a server-side draft and replaces its media / breakdown / evidence lists.
 * Returns the draft id. Only works while the Raise is a draft (or rejected and being fixed).
 */
export async function saveRaiseDraft(sb: SupabaseClient, id: string | null, d: DraftInput): Promise<string> {
  const cols = draftColumns(d);
  let rid = id;
  if (rid) {
    const { data, error } = await sb
      .from("raises")
      .update(cols as never)
      .eq("id", rid)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) rid = null; // deleted or no longer editable → start a fresh draft
  }
  if (!rid) {
    const { data, error } = await sb
      .from("raises")
      .insert(cols as never)
      .select("id")
      .single();
    if (error) throw error;
    rid = (data as { id: string }).id;
  }
  const replace = async (table: string, rows: Record<string, unknown>[]) => {
    const del = await sb.from(table).delete().eq("raise_id", rid);
    if (del.error) throw del.error;
    if (rows.length) {
      const ins = await sb.from(table).insert(rows.map((r) => ({ ...r, raise_id: rid })) as never);
      if (ins.error) throw ins.error;
    }
  };
  if (d.images)
    await replace(
      "raise_media",
      d.images.map((path, sort) => ({ path, sort })),
    );
  if (d.breakdown)
    await replace(
      "raise_breakdown",
      d.breakdown
        .filter((b) => b.label?.trim())
        .map((b, sort) => ({
          label: b.label.trim().slice(0, 120),
          amount_minor: toMinor(Number(b.amount) || 0),
          spec: b.spec?.trim() || null,
          sort,
        })),
    );
  if (d.evidence)
    await replace(
      "raise_evidence",
      d.evidence.map((e) => ({
        kind: e.kind,
        name: e.name.slice(0, 200),
        path: (e as { path?: string }).path ?? null,
      })),
    );
  return rid!;
}

/** Latest editable draft for the signed-in user (to resume on another device). */
export async function fetchMyLatestDraft(sb: SupabaseClient, uid: string) {
  const { data, error } = await sb
    .from("raises")
    .select(RAISE_SELECT)
    .eq("creator_id", uid)
    .eq("status", "draft")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ? toRaise(data as RaiseRow) : null;
}

/** Wizard values for an existing DB draft. */
export function raiseToDraft(r: LiveRaise): Partial<RaiseDraft> & { images: string[] } {
  return {
    categorySlug: r.categorySlug,
    title: r.title,
    excerpt: r.excerpt,
    location: r.location,
    currency: "USD",
    goal: r.goal,
    fundingModel: r.fundingModel,
    flexibleOutcome: r.flexibleOutcome ?? "",
    deadline: r.deadline,
    story: r.story.join("\n\n"),
    breakdown: r.breakdown.length ? r.breakdown.map((b) => ({ ...b, spec: b.spec ?? "" })) : undefined,
    needSummary: r.need.summary,
    substitutions: r.need.substitutions ?? "",
    evidence: r.evidenceItems.map((e) => ({ name: e.name, kind: e.kind, path: e.path ?? undefined })),
    images: r.mediaPaths,
  };
}

const safeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40) || "file";

/** Uploads a (pre-shrunk) image to the public raise-media bucket. Returns the object path. */
export async function uploadRaiseImage(sb: SupabaseClient, uid: string, folder: string, blob: Blob, name: string) {
  const ext =
    blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : blob.type === "image/gif" ? "gif" : "jpg";
  const path = `${uid}/${folder}/${Date.now().toString(36)}-${safeName(name)}.${ext}`;
  const { error } = await sb.storage
    .from(RAISE_MEDIA_BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw error;
  return path;
}

/** Uploads evidence to the private bucket (only the creator and admins can read it). Returns the path. */
export async function uploadRaiseEvidence(sb: SupabaseClient, uid: string, folder: string, file: File) {
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().slice(0, 5);
  const path = `${uid}/${folder}/${Date.now().toString(36)}-${safeName(file.name)}.${ext}`;
  const { error } = await sb.storage
    .from(RAISE_EVIDENCE_BUCKET)
    .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (error) throw error;
  return path;
}

/** Short-lived link to a private evidence file (creator or admin only — enforced by Storage RLS). */
export async function evidenceSignedUrl(sb: SupabaseClient, path: string) {
  const { data, error } = await sb.storage.from(RAISE_EVIDENCE_BUCKET).createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function submitRaise(sb: SupabaseClient, id: string) {
  const { data, error } = await sb.rpc("submit_raise", { rid: id });
  if (error) throw error;
  return data as RaiseRow;
}

export async function withdrawRaise(sb: SupabaseClient, id: string) {
  const { error } = await sb.rpc("withdraw_raise", { rid: id });
  if (error) throw error;
}

export async function deleteRaiseDraft(sb: SupabaseClient, id: string) {
  const { error } = await sb.from("raises").delete().eq("id", id).eq("status", "draft");
  if (error) throw error;
}

/** After submission only the summary and story can change (enforced by a trigger). */
export async function updateLiveRaiseText(sb: SupabaseClient, id: string, excerpt: string, story: string) {
  const { error } = await sb
    .from("raises")
    .update({ excerpt, story } as never)
    .eq("id", id);
  if (error) throw error;
}

export async function postRaiseUpdate(sb: SupabaseClient, raiseId: string, title: string, body: string) {
  const { data, error } = await sb
    .from("raise_updates")
    .insert({ raise_id: raiseId, title, body } as never)
    .select("id, title, body, created_at")
    .single();
  if (error) throw error;
  const u = data as { id: string; title: string; body: string; created_at: string };
  return { id: u.id, title: u.title, body: u.body, date: u.created_at };
}

export async function requestRaiseExtension(sb: SupabaseClient, raiseId: string, newDeadline: string, reason: string) {
  const { error } = await sb.rpc("request_raise_extension", { rid: raiseId, new_deadline: newDeadline, reason });
  if (error) throw error;
}

/* ───────────── Saves ───────────── */

export async function fetchSavedRaiseIds(sb: SupabaseClient) {
  const { data, error } = await sb.from("raise_saves").select("raise_id").order("created_at", { ascending: false });
  if (error) throw error;
  return (data as { raise_id: string }[]).map((r) => r.raise_id);
}

export async function setRaiseSaved(sb: SupabaseClient, raiseId: string, saved: boolean) {
  const { error } = saved
    ? await sb.from("raise_saves").upsert({ raise_id: raiseId } as never, { ignoreDuplicates: true })
    : await sb.from("raise_saves").delete().eq("raise_id", raiseId);
  if (error) throw error;
}

/* ───────────── Admin ───────────── */

export async function fetchAdminRaises(sb: SupabaseClient) {
  const { data, error } = await sb
    .from("raises")
    .select(CARD_SELECT)
    .neq("status", "draft")
    .order("submitted_at", { ascending: false, nullsFirst: false })
    .limit(500);
  if (error) throw error;
  return (data as RaiseRow[]).map(toRaise);
}

export async function reviewRaise(sb: SupabaseClient, id: string, approve: boolean, reason?: string) {
  const { error } = await sb.rpc("review_raise", { rid: id, approve, reason: reason ?? null });
  if (error) throw error;
}

export async function cancelRaise(sb: SupabaseClient, id: string, reason: string) {
  const { error } = await sb.rpc("cancel_raise", { rid: id, reason });
  if (error) throw error;
}

export type ExtensionRow = {
  id: string;
  raise_id: string;
  old_deadline: string;
  new_deadline: string;
  reason: string;
  status: "pending" | "approved" | "declined";
  decision_note: string | null;
  created_at: string;
  raise: One<{ id: string; slug: string; title: string; creator: One<{ name: string; username: string | null }> }>;
};

export async function fetchExtensions(sb: SupabaseClient) {
  const { data, error } = await sb
    .from("raise_extensions")
    .select("*, raise:raises(id, slug, title, creator:profiles!creator_id(name, username))")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ExtensionRow[]).map((e) => {
    const r = one(e.raise);
    return { ...e, raise: r ? { ...r, creator: one(r.creator) } : null };
  });
}

export async function decideExtension(sb: SupabaseClient, id: string, approve: boolean, note?: string) {
  const { error } = await sb.rpc("decide_raise_extension", { eid: id, approve, note: note ?? null });
  if (error) throw error;
}

export async function fetchRaiseAudit(sb: SupabaseClient, id: string) {
  const { data, error } = await sb
    .from("audit_logs")
    .select("id, action, reason, created_at, actor_id")
    .eq("target_type", "raise")
    .eq("target_id", id)
    .order("id", { ascending: false });
  if (error) return [];
  const rows = data as {
    id: number;
    action: string;
    reason: string | null;
    created_at: string;
    actor_id: string | null;
  }[];
  const ids = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await sb.from("profiles").select("id, name").in("id", ids);
    (ps as { id: string; name: string }[] | null)?.forEach((p) => names.set(p.id, p.name || "Member"));
  }
  return rows.map((r) => ({ ...r, actorName: (r.actor_id && names.get(r.actor_id)) || "System" }));
}

/* ───────────── Leaderboard (counts only, never amounts) ───────────── */

export async function fetchSupporterLeaderboard(sb: SupabaseClient, limit = 50) {
  const { data, error } = await sb.rpc("supporter_leaderboard", { lim: limit });
  if (error) throw error;
  return data as { user_id: string; raises_backed: number; contributions: number; first_backed: string }[];
}
