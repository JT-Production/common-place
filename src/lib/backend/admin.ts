import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Admin console + support tickets on Supabase (supabase/migrations/0006_admin_support.sql).
 * Every admin call is checked again in the database (`is_admin()` inside security-definer functions).
 */

/* ───────────── Errors ───────────── */

export function adminErrorMessage(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? String(e);
  if (err?.code === "PGRST202" || /Could not find the function|does not exist/i.test(msg))
    return "The admin tables aren't set up yet. Run supabase/migrations/0006_admin_support.sql.";
  if (/row-level security|permission denied/i.test(msg)) return "You don't have permission to do that.";
  return msg;
}

/** Missing 0006 (function/table not found) → treat as "nothing yet" instead of crashing the page. */
export const isMissingSetup = (e: unknown) => {
  const code = (e as { code?: string } | null)?.code;
  return code === "PGRST202" || code === "PGRST205" || code === "42P01" || code === "42883";
};

/* ───────────── Metrics ───────────── */

export type AdminMetrics = {
  totals: {
    members: number;
    members_new_7d: number;
    members_restricted: number;
    pending_verifications: number;
    posts: number;
    posts_7d: number;
    raises_pending: number;
    raises_live: number;
    raises_completed: number;
    raises_unsuccessful: number;
    raised_usd_minor: number;
    contributions: number;
    avg_funded_pct: number;
    extensions_pending: number;
    open_reports: number;
    open_listing_reports: number;
    open_tickets: number;
  };
  daily: { day: string; signups: number; posts: number; raises: number }[];
  by_category: { slug: string; raises: number; contributions: number }[];
  by_country: { country: string; members: number }[];
};

export async function fetchAdminMetrics(sb: SupabaseClient, days = 30): Promise<AdminMetrics> {
  const { data, error } = await sb.rpc("admin_metrics", { num_days: days });
  if (error) throw error;
  return data as AdminMetrics;
}

/* ───────────── Users ───────────── */

export type AdminUser = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  avatar_url: string | null;
  country: string;
  location: string | null;
  role: "member" | "admin";
  status: "active" | "restricted" | "suspended";
  verification: "unverified" | "pending" | "verified";
  onboarded: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  raises_count: number;
  posts_count: number;
  open_reports: number;
};

export async function fetchAdminUsers(sb: SupabaseClient): Promise<AdminUser[]> {
  const { data, error } = await sb.rpc("admin_list_users");
  if (error) throw error;
  return data as AdminUser[];
}

export async function fetchAdminUser(sb: SupabaseClient, id: string): Promise<AdminUser | null> {
  const { data, error } = await sb.rpc("admin_list_users", { uid: id });
  if (error) throw error;
  return ((data as AdminUser[]) ?? [])[0] ?? null;
}

export async function setUserStatus(sb: SupabaseClient, id: string, status: AdminUser["status"], reason: string) {
  const { error } = await sb.rpc("admin_set_user_status", { uid: id, new_status: status, reason });
  if (error) throw new Error(adminErrorMessage(error));
}

export async function setUserVerification(sb: SupabaseClient, id: string, verified: boolean, reason?: string) {
  const { error } = await sb.rpc("admin_set_verification", { uid: id, verified, reason: reason ?? null });
  if (error) throw new Error(adminErrorMessage(error));
}

/* ───────────── Reports ───────────── */

export type ReportStatus = "open" | "investigating" | "dismissed" | "actioned";
export type AdminReport = {
  id: string;
  target_type: "post" | "comment" | "profile" | "raise";
  target_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  resolution: string | null;
  created_at: string;
  reporter: string;
  /** Human label for the reported thing (post excerpt, profile name, Raise title). */
  targetLabel: string;
  /** Where an admin can look at it. */
  targetHref: string | null;
};

const excerpt = (s: string | null | undefined, n = 70) => (!s ? "" : s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

export async function fetchAdminReports(sb: SupabaseClient, filter?: { profileId?: string }): Promise<AdminReport[]> {
  let req = sb
    .from("content_reports")
    .select("id, reporter_id, target_type, target_id, reason, details, status, resolution, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (filter?.profileId) req = req.eq("target_type", "profile").eq("target_id", filter.profileId);
  const { data, error } = await req;
  if (error) throw error;
  const rows = data as (Omit<AdminReport, "reporter" | "targetLabel" | "targetHref"> & {
    reporter_id: string | null;
  })[];
  const ids = (t: string) => [...new Set(rows.filter((r) => r.target_type === t).map((r) => r.target_id))];
  const profileIds = [
    ...new Set([...ids("profile"), ...rows.map((r) => r.reporter_id).filter((x): x is string => !!x)]),
  ];
  const [profiles, posts, comments, raises] = await Promise.all([
    profileIds.length
      ? sb.from("profiles").select("id, name, username").in("id", profileIds)
      : Promise.resolve({ data: [] }),
    ids("post").length ? sb.from("posts").select("id, body").in("id", ids("post")) : Promise.resolve({ data: [] }),
    ids("comment").length
      ? sb.from("post_comments").select("id, body, post_id").in("id", ids("comment"))
      : Promise.resolve({ data: [] }),
    ids("raise").length ? sb.from("raises").select("id, title").in("id", ids("raise")) : Promise.resolve({ data: [] }),
  ]);
  const P = new Map(
    ((profiles.data ?? []) as { id: string; name: string; username: string | null }[]).map((p) => [p.id, p]),
  );
  const PO = new Map(((posts.data ?? []) as { id: string; body: string }[]).map((p) => [p.id, p]));
  const CO = new Map(((comments.data ?? []) as { id: string; body: string; post_id: string }[]).map((c) => [c.id, c]));
  const RA = new Map(((raises.data ?? []) as { id: string; title: string }[]).map((r) => [r.id, r]));
  return rows.map((r) => {
    let targetLabel = "Deleted content";
    let targetHref: string | null = null;
    if (r.target_type === "profile" && P.get(r.target_id)) {
      targetLabel = P.get(r.target_id)!.name || "Member";
      targetHref = `/admin/users/${r.target_id}`;
    } else if (r.target_type === "post" && PO.get(r.target_id)) {
      targetLabel = excerpt(PO.get(r.target_id)!.body) || "Post";
      targetHref = `/posts/${r.target_id}`;
    } else if (r.target_type === "comment" && CO.get(r.target_id)) {
      targetLabel = excerpt(CO.get(r.target_id)!.body) || "Comment";
      targetHref = `/posts/${CO.get(r.target_id)!.post_id}`;
    } else if (r.target_type === "raise" && RA.get(r.target_id)) {
      targetLabel = RA.get(r.target_id)!.title;
      targetHref = `/admin/raises/${r.target_id}`;
    }
    return {
      ...r,
      reporter: (r.reporter_id && P.get(r.reporter_id)?.name) || "Deleted account",
      targetLabel,
      targetHref,
    };
  });
}

export async function updateReport(sb: SupabaseClient, id: string, status: ReportStatus, note?: string) {
  const { error } = await sb.rpc("admin_update_report", { rid: id, st: status, note: note ?? null });
  if (error) throw new Error(adminErrorMessage(error));
}

/* ───────────── Audit log ───────────── */

export type AuditEntry = {
  id: number;
  action: string;
  target_type: string;
  target_id: string;
  reason: string | null;
  created_at: string;
  actorName: string;
};

export async function fetchAuditLog(sb: SupabaseClient, limit = 300): Promise<AuditEntry[]> {
  const { data, error } = await sb
    .from("audit_logs")
    .select("id, action, target_type, target_id, reason, created_at, actor_id")
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = data as (Omit<AuditEntry, "actorName"> & { actor_id: string | null })[];
  const ids = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await sb.from("profiles").select("id, name").in("id", ids);
    (ps as { id: string; name: string }[] | null)?.forEach((p) => names.set(p.id, p.name || "Member"));
  }
  return rows.map(({ actor_id, ...r }) => ({ ...r, actorName: (actor_id && names.get(actor_id)) || "System" }));
}

/** "user.restricted" → "Restricted user", "raise.approved" → "Approved Raise", unknown → humanised. */
export function describeAction(action: string): string {
  const [area, verb = ""] = action.split(".");
  const noun: Record<string, string> = {
    user: "user",
    raise: "Raise",
    report: "report",
    support: "ticket",
    source: "source",
    listing: "listing",
  };
  const v = verb.replace(/_/g, " ");
  return `${v.charAt(0).toUpperCase()}${v.slice(1)} ${noun[area] ?? area}`.trim();
}

/* ───────────── Support tickets ───────────── */

export const TICKET_CATEGORIES = [
  { value: "raises", label: "Raises" },
  { value: "contributions", label: "Contributions" },
  { value: "payouts", label: "Payouts & proof of purchase" },
  { value: "account", label: "Account & verification" },
  { value: "report", label: "Report a user" },
  { value: "other", label: "Other" },
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number]["value"];
export const ticketCategoryLabel = (c: string) => TICKET_CATEGORIES.find((x) => x.value === c)?.label ?? c;

export type TicketStatus = "open" | "awaiting_reply" | "resolved";
export type Ticket = {
  id: string;
  ref: number;
  requester_id: string;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  created_at: string;
  last_message_at: string;
  requester?: { name: string; username: string | null; avatar_url: string | null } | null;
  message_count?: number;
};
export type TicketMessage = {
  id: string;
  from_staff: boolean;
  body: string;
  created_at: string;
  author_id: string | null;
};

export const ticketRef = (t: { ref: number }) => `T-${t.ref}`;

const TICKET_SELECT =
  "id, ref, requester_id, category, subject, status, created_at, last_message_at, requester:profiles!requester_id(name, username, avatar_url), support_messages(count)";

type TicketRow = Omit<Ticket, "message_count"> & { support_messages: { count: number }[] };
const toTicket = ({ support_messages, ...t }: TicketRow): Ticket => ({
  ...t,
  message_count: support_messages?.[0]?.count ?? 0,
});

/** The signed-in member's tickets (RLS limits rows to their own; admins see all, so filter explicitly). */
export async function fetchMyTickets(sb: SupabaseClient, uid: string): Promise<Ticket[]> {
  const { data, error } = await sb
    .from("support_tickets")
    .select(TICKET_SELECT)
    .eq("requester_id", uid)
    .order("last_message_at", { ascending: false });
  if (error) throw error;
  return (data as unknown as TicketRow[]).map(toTicket);
}

export async function fetchAllTickets(sb: SupabaseClient): Promise<Ticket[]> {
  const { data, error } = await sb
    .from("support_tickets")
    .select(TICKET_SELECT)
    .order("last_message_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data as unknown as TicketRow[]).map(toTicket);
}

export async function fetchTicket(
  sb: SupabaseClient,
  id: string,
): Promise<{ ticket: Ticket; messages: TicketMessage[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [{ data: t, error }, { data: m, error: e2 }] = await Promise.all([
    sb.from("support_tickets").select(TICKET_SELECT).eq("id", id).maybeSingle(),
    sb
      .from("support_messages")
      .select("id, from_staff, body, created_at, author_id")
      .eq("ticket_id", id)
      .order("created_at"),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  return t ? { ticket: toTicket(t as unknown as TicketRow), messages: (m ?? []) as TicketMessage[] } : null;
}

export async function openTicket(sb: SupabaseClient, category: TicketCategory, subject: string, message: string) {
  const { data, error } = await sb.rpc("open_support_ticket", { cat: category, subj: subject, msg: message });
  if (error) throw new Error(adminErrorMessage(error));
  return data as string;
}

export async function replyToTicket(sb: SupabaseClient, id: string, message: string) {
  const { error } = await sb.rpc("reply_support_ticket", { tid: id, msg: message });
  if (error) throw new Error(adminErrorMessage(error));
}

export async function setTicketStatus(sb: SupabaseClient, id: string, status: "open" | "resolved") {
  const { error } = await sb.rpc("set_support_ticket_status", { tid: id, st: status });
  if (error) throw new Error(adminErrorMessage(error));
}
