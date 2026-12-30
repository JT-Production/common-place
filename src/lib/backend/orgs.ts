import type { SupabaseClient } from "@supabase/supabase-js";
import { todayIso } from "@/lib/formatters";
import type {
  Application,
  ApplicationStatus,
  CurrencyCode,
  Institution,
  Opportunity,
  OpportunityType,
  OrgKind,
} from "@/types";

/**
 * Organisations, opportunities and applications on Supabase (supabase/migrations/0007_orgs_verification.sql).
 * Rules live in the database: only verified organisations can publish, applications and their documents are
 * private to the applicant and the organisation, and every status change goes through a checked function.
 */

/* ───────────── Errors ───────────── */

export function orgErrorMessage(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? String(e);
  if (err?.code === "PGRST202" || err?.code === "PGRST205" || /Could not find the (function|table)/i.test(msg))
    return "Organisations aren't set up yet. Run supabase/migrations/0007_orgs_verification.sql.";
  if (/row-level security|permission denied/i.test(msg)) return "You don't have permission to do that.";
  if (/check constraint/i.test(msg)) return "One of the fields isn't in the allowed format.";
  return msg;
}

const fail = (e: unknown): never => {
  throw new Error(orgErrorMessage(e));
};

/* ───────────── Organisations ───────────── */

export const ORG_COLS =
  "id, owner_id, slug, name, kind, tagline, description, mission, industry, location, website, contact_email, logo_url, cover_url, verification, submitted_at, verified_at, created_at";

export type OrgRow = {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  kind: OrgKind;
  tagline: string | null;
  description: string | null;
  mission: string | null;
  industry: string | null;
  location: string | null;
  website: string | null;
  contact_email: string | null;
  logo_url: string | null;
  cover_url: string | null;
  verification: Institution["verification"];
  submitted_at: string | null;
  verified_at: string | null;
  created_at: string;
};

export type DbInstitution = Institution & { ownerId: string; submittedAt: string | null; verifiedAt: string | null };

export function toInstitution(r: OrgRow): DbInstitution {
  return {
    id: r.id,
    ownerId: r.owner_id,
    slug: r.slug,
    name: r.name,
    kind: r.kind,
    logo: r.logo_url ?? "",
    cover: r.cover_url ?? "",
    tagline: r.tagline ?? "",
    mission: r.mission ?? "",
    description: r.description ?? "",
    industry: r.industry ?? "",
    location: r.location ?? "",
    website: r.website ?? "",
    socials: [],
    verification: r.verification,
    canPublish: r.verification === "verified",
    followers: 0,
    joinedAt: r.created_at,
    contactEmail: r.contact_email ?? "",
    submittedAt: r.submitted_at,
    verifiedAt: r.verified_at,
  };
}

export async function fetchMyOrg(sb: SupabaseClient, ownerId: string): Promise<DbInstitution | null> {
  const { data, error } = await sb.from("organisations").select(ORG_COLS).eq("owner_id", ownerId).maybeSingle();
  if (error) fail(error);
  return data ? toInstitution(data as OrgRow) : null;
}

export async function fetchOrgBySlug(sb: SupabaseClient, slug: string): Promise<DbInstitution | null> {
  const { data, error } = await sb.from("organisations").select(ORG_COLS).eq("slug", slug).maybeSingle();
  if (error) fail(error);
  return data ? toInstitution(data as OrgRow) : null;
}

/** Verified organisations for Discover (suspended ones are hidden by RLS). */
export async function fetchPublicOrgs(sb: SupabaseClient): Promise<DbInstitution[]> {
  const { data, error } = await sb
    .from("organisations")
    .select(ORG_COLS)
    .eq("verification", "verified")
    .order("verified_at", { ascending: false })
    .limit(200);
  if (error) fail(error);
  return (data as OrgRow[]).map(toInstitution);
}

export type OrgWrite = Partial<
  Pick<
    OrgRow,
    | "name"
    | "kind"
    | "tagline"
    | "description"
    | "mission"
    | "industry"
    | "location"
    | "website"
    | "contact_email"
    | "logo_url"
    | "cover_url"
  >
>;

/** Empty strings become null so the URL/email format checks don't reject a cleared field. */
const nullify = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && !v.trim() ? null : v])) as T;

export async function updateOrg(sb: SupabaseClient, id: string, patch: OrgWrite): Promise<DbInstitution> {
  const { data, error } = await sb.from("organisations").update(nullify(patch)).eq("id", id).select(ORG_COLS).single();
  if (error) fail(error);
  return toInstitution(data as OrgRow);
}

export async function submitOrgVerification(sb: SupabaseClient) {
  const { error } = await sb.rpc("submit_org_verification");
  if (error) fail(error);
}

/* ───────────── Opportunities ───────────── */

export type OppRow = {
  id: string;
  org_id: string;
  slug: string;
  type: OpportunityType;
  title: string;
  summary: string;
  description: string;
  category_slug: string | null;
  location: string;
  remote: boolean;
  amount_min: number | null;
  amount_max: number | null;
  currency: CurrencyCode;
  compensation: string | null;
  eligibility: string[];
  required_documents: string[];
  selection_criteria: string[];
  instructions: string;
  opens_at: string;
  closes_at: string;
  apply_on_platform: boolean;
  external_url: string | null;
  image_url: string | null;
  status: Opportunity["status"];
  unpublished_reason: string | null;
  applicant_count: number;
  published_at: string | null;
  created_at: string;
  organisations?: OrgRow | null;
};

export const OPP_SELECT = `*, organisations(${ORG_COLS})`;

export const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export function toOpportunity(r: OppRow): Opportunity {
  const org = r.organisations ? toInstitution(r.organisations) : undefined;
  // A published opportunity past its closing date reads as closed everywhere.
  const status = r.status === "open" && r.closes_at < todayIso() ? "closed" : r.status;
  const max = r.amount_max != null ? Number(r.amount_max) : 0;
  return {
    id: r.id,
    slug: r.slug,
    orgId: r.org_id,
    type: r.type,
    title: r.title,
    summary: r.summary,
    description: paragraphs(r.description),
    amount:
      max > 0
        ? { min: r.amount_min != null ? Number(r.amount_min) || undefined : undefined, max, currency: r.currency }
        : undefined,
    compensation: r.compensation ?? undefined,
    location: r.location || (r.remote ? "Remote" : ""),
    remote: r.remote,
    eligibility: r.eligibility,
    requiredDocuments: r.required_documents,
    instructions: r.instructions,
    selectionCriteria: r.selection_criteria,
    categorySlugs: r.category_slug ? [r.category_slug] : [],
    opensAt: r.opens_at,
    closesAt: r.closes_at,
    status,
    applicants: r.applicant_count,
    applyOnPlatform: r.apply_on_platform,
    externalUrl: r.external_url ?? undefined,
    image: r.image_url ?? org?.cover ?? "",
    org: org && {
      id: org.id,
      slug: org.slug,
      name: org.name,
      logo: org.logo,
      kind: org.kind,
      location: org.location,
      verification: org.verification,
    },
    unpublishedReason: r.unpublished_reason ?? undefined,
  };
}

/** Published opportunities (open + closed) from active organisations — RLS enforces the same. */
export async function fetchPublicOpportunities(sb: SupabaseClient, limit = 300): Promise<Opportunity[]> {
  const { data, error } = await sb
    .from("org_opportunities")
    .select(OPP_SELECT)
    .in("status", ["open", "closed"])
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) fail(error);
  return (data as OppRow[]).map(toOpportunity);
}

export async function fetchOpportunityBySlug(sb: SupabaseClient, slug: string): Promise<Opportunity | null> {
  const { data, error } = await sb.from("org_opportunities").select(OPP_SELECT).eq("slug", slug).maybeSingle();
  if (error) fail(error);
  return data ? toOpportunity(data as OppRow) : null;
}

export async function fetchOpportunitiesByIds(sb: SupabaseClient, ids: string[]): Promise<Opportunity[]> {
  if (!ids.length) return [];
  const { data, error } = await sb.from("org_opportunities").select(OPP_SELECT).in("id", ids);
  if (error) fail(error);
  return (data as OppRow[]).map(toOpportunity);
}

/** Everything the viewer may see for one organisation (owners and admins also get drafts). */
export async function fetchOrgOpportunities(sb: SupabaseClient, orgId: string): Promise<Opportunity[]> {
  const { data, error } = await sb
    .from("org_opportunities")
    .select(OPP_SELECT)
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  if (error) fail(error);
  return (data as OppRow[]).map(toOpportunity);
}

export type OpportunityInput = {
  type: OpportunityType;
  title: string;
  summary: string;
  description: string;
  category_slug: string | null;
  location: string;
  remote: boolean;
  amount_min: number | null;
  amount_max: number | null;
  currency: CurrencyCode;
  compensation: string | null;
  eligibility: string[];
  required_documents: string[];
  selection_criteria: string[];
  instructions: string;
  opens_at: string;
  closes_at: string;
  apply_on_platform: boolean;
  external_url: string | null;
  image_url: string | null;
  status: "draft" | "open";
};

export async function createOpportunity(sb: SupabaseClient, orgId: string, input: OpportunityInput) {
  const { data, error } = await sb
    .from("org_opportunities")
    .insert({ ...input, org_id: orgId })
    .select("id, slug, status")
    .single();
  if (error) fail(error);
  return data as { id: string; slug: string; status: Opportunity["status"] };
}

export async function updateOpportunity(
  sb: SupabaseClient,
  id: string,
  input: Omit<OpportunityInput, "status"> & { status?: "draft" | "open" },
) {
  const { data, error } = await sb
    .from("org_opportunities")
    .update(input)
    .eq("id", id)
    .select("id, slug, status")
    .single();
  if (error) fail(error);
  return data as { id: string; slug: string; status: Opportunity["status"] };
}

export async function setOpportunityStatus(sb: SupabaseClient, id: string, status: "draft" | "open" | "closed") {
  const { error } = await sb.from("org_opportunities").update({ status }).eq("id", id);
  if (error) fail(error);
}

export async function deleteOpportunity(sb: SupabaseClient, id: string) {
  const { data, error } = await sb.from("org_opportunities").delete().eq("id", id).select("id");
  if (error) fail(error);
  if (!data?.length) throw new Error("Only drafts without applications can be deleted.");
}

/* ───────────── Applications ───────────── */

export const DOC_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx";
const DOC_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export function validateDoc(
  file: File,
  types = DOC_TYPES,
  typeHint = "Use a PDF, Word document or image (JPG, PNG, WebP).",
): string | null {
  if (!types.includes(file.type)) return typeHint;
  if (file.size > MAX_DOC_BYTES) return "Files must be 10 MB or smaller.";
  return null;
}

const safeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(-80) || "file";

/** Uploads to a private bucket under <uid>/… (the only folder the user may write). Returns the object path. */
export async function uploadPrivateFile(sb: SupabaseClient, bucket: string, uid: string, file: File) {
  const path = `${uid}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message.includes("mime") ? "That file type isn't allowed." : error.message);
  return path;
}

/** Short-lived link to a private document (RLS decides who may create it). */
export async function signedUrl(sb: SupabaseClient, bucket: string, path: string, seconds = 300) {
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, seconds);
  if (error || !data) throw new Error("You can't open this document.");
  return data.signedUrl;
}

export type AppDocument = { id: string; label: string; fileName: string; path: string; size: number | null };

export type DbApplication = Application & {
  opportunity?: Opportunity;
  files: AppDocument[];
  portfolioUrl?: string;
  applicantUsername?: string;
  applicantHeadline?: string;
};

type AppRow = {
  id: string;
  opportunity_id: string;
  applicant_id: string;
  pitch: string;
  answers: { q: string; a: string }[];
  portfolio_url: string | null;
  status: ApplicationStatus;
  decision_note: string | null;
  created_at: string;
  profiles: { name: string; username: string | null; avatar_url: string | null; headline: string | null } | null;
  application_documents: { id: string; label: string; file_name: string; path: string; size_bytes: number | null }[];
  application_events: { status: ApplicationStatus; note: string | null; created_at: string }[];
  org_opportunities?: OppRow | null;
};

const APP_SELECT = `id, opportunity_id, applicant_id, pitch, answers, portfolio_url, status, decision_note, created_at,
  profiles!applicant_id(name, username, avatar_url, headline),
  application_documents(id, label, file_name, path, size_bytes),
  application_events(status, note, created_at),
  org_opportunities(${OPP_SELECT})`;

function toApplication(r: AppRow): DbApplication {
  return {
    id: r.id,
    opportunityId: r.opportunity_id,
    applicantId: r.applicant_id,
    applicantName: r.profiles?.name || "Member",
    applicantAvatar: r.profiles?.avatar_url ?? undefined,
    applicantUsername: r.profiles?.username ?? undefined,
    applicantHeadline: r.profiles?.headline ?? undefined,
    status: r.status,
    submittedAt: r.created_at,
    pitch: r.pitch,
    answers: Array.isArray(r.answers) ? r.answers : [],
    documents: r.application_documents.map((d) => d.label),
    files: r.application_documents.map((d) => ({
      id: d.id,
      label: d.label,
      fileName: d.file_name,
      path: d.path,
      size: d.size_bytes,
    })),
    portfolioUrl: r.portfolio_url ?? undefined,
    timeline: [...r.application_events]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ status: e.status, date: e.created_at, note: e.note ?? undefined })),
    decisionNote: r.decision_note ?? undefined,
    opportunity: r.org_opportunities ? toOpportunity(r.org_opportunities) : undefined,
  };
}

export async function fetchMyApplications(sb: SupabaseClient, uid: string): Promise<DbApplication[]> {
  const { data, error } = await sb
    .from("opportunity_applications")
    .select(APP_SELECT)
    .eq("applicant_id", uid)
    .order("created_at", { ascending: false });
  if (error) fail(error);
  return (data as unknown as AppRow[]).map(toApplication);
}

/** Applications to one organisation's opportunities (RLS: the organisation login and admins only). */
export async function fetchOrgApplications(sb: SupabaseClient, orgId: string): Promise<DbApplication[]> {
  const { data, error } = await sb
    .from("opportunity_applications")
    .select(APP_SELECT.replace(`org_opportunities(${OPP_SELECT})`, `org_opportunities!inner(${OPP_SELECT})`))
    .eq("org_opportunities.org_id", orgId)
    .order("created_at", { ascending: false });
  if (error) fail(error);
  return (data as unknown as AppRow[]).map(toApplication);
}

export async function fetchApplication(sb: SupabaseClient, id: string): Promise<DbApplication | null> {
  const { data, error } = await sb.from("opportunity_applications").select(APP_SELECT).eq("id", id).maybeSingle();
  if (error) fail(error);
  return data ? toApplication(data as unknown as AppRow) : null;
}

export async function applyToOpportunity(
  sb: SupabaseClient,
  input: {
    opportunityId: string;
    pitch: string;
    answers: { q: string; a: string }[];
    portfolio: string | null;
    docs: { label: string; path: string; name: string; size: number; mime: string }[];
  },
): Promise<string> {
  const { data, error } = await sb.rpc("apply_to_opportunity", {
    opp: input.opportunityId,
    pitch: input.pitch,
    answers: input.answers,
    portfolio: input.portfolio,
    docs: input.docs,
  });
  if (error) fail(error);
  return data as string;
}

export async function withdrawApplication(sb: SupabaseClient, id: string) {
  const { error } = await sb.rpc("withdraw_application", { aid: id });
  if (error) fail(error);
}

export async function decideApplication(sb: SupabaseClient, id: string, status: ApplicationStatus, note?: string) {
  const { error } = await sb.rpc("decide_application", { aid: id, st: status, note: note ?? null });
  if (error) fail(error);
}

export async function fetchApplicationNote(sb: SupabaseClient, id: string): Promise<string> {
  const { data, error } = await sb.from("application_notes").select("body").eq("application_id", id).maybeSingle();
  if (error) fail(error);
  return (data?.body as string | undefined) ?? "";
}

export async function saveApplicationNote(sb: SupabaseClient, id: string, body: string) {
  const { error } = await sb.rpc("save_application_note", { aid: id, body });
  if (error) fail(error);
}

/* ───────────── Admin ───────────── */

export type AdminOrg = {
  id: string;
  slug: string;
  name: string;
  kind: OrgKind;
  website: string | null;
  contact_email: string | null;
  description: string | null;
  location: string | null;
  logo_url: string | null;
  verification: Institution["verification"];
  submitted_at: string | null;
  created_at: string;
  owner_id: string;
  login_email: string;
  owner_status: "active" | "restricted" | "suspended";
  opportunities: number;
  live_opportunities: number;
  applications: number;
};

export async function fetchAdminOrgs(sb: SupabaseClient): Promise<AdminOrg[]> {
  const { data, error } = await sb.rpc("admin_list_organisations");
  if (error) fail(error);
  return data as AdminOrg[];
}

export async function setOrgVerification(sb: SupabaseClient, id: string, verified: boolean, reason?: string) {
  const { error } = await sb.rpc("admin_set_org_verification", { oid: id, verified, reason: reason ?? null });
  if (error) fail(error);
}

/** Every opportunity (admins see drafts and unpublished ones too). */
export async function fetchAdminOpportunities(sb: SupabaseClient): Promise<Opportunity[]> {
  const { data, error } = await sb
    .from("org_opportunities")
    .select(OPP_SELECT)
    .neq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) fail(error);
  return (data as OppRow[]).map(toOpportunity);
}

export async function setOpportunityPublished(sb: SupabaseClient, id: string, publish: boolean, reason?: string) {
  const { error } = await sb.rpc("admin_set_opportunity_published", { oid: id, publish, reason: reason ?? null });
  if (error) fail(error);
}

/** Does the official email's domain match the website? A hint for the manual check, not a rule. */
export function emailMatchesWebsite(email?: string | null, website?: string | null) {
  if (!email || !website) return false;
  const domain = email.split("@")[1]?.toLowerCase();
  let host = "";
  try {
    host = new URL(website).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return false;
  }
  return !!domain && (domain === host || domain.endsWith(`.${host}`) || host.endsWith(`.${domain}`));
}
