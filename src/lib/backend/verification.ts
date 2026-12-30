import type { SupabaseClient } from "@supabase/supabase-js";
import { orgErrorMessage, uploadPrivateFile, validateDoc } from "./orgs";

/**
 * Identity verification requests and contact-form messages (supabase/migrations/0007_orgs_verification.sql).
 * ID documents live in the private `identity-docs` bucket: only the member and admins can open them.
 */

const fail = (e: unknown): never => {
  throw new Error(orgErrorMessage(e));
};

export const ID_BUCKET = "identity-docs";
export const ID_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf";
const ID_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const validateIdDoc = (file: File) => validateDoc(file, ID_TYPES, "Use a photo (JPG, PNG, WebP) or a PDF.");

export const DOC_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "national_id", label: "National ID card (e.g. NIN slip or card)" },
  { value: "drivers_licence", label: "Driver's licence" },
  { value: "voters_card", label: "Voter's card" },
  { value: "residence_permit", label: "Residence permit" },
] as const;
export type DocType = (typeof DOC_TYPES)[number]["value"];
export const docTypeLabel = (v: string) => DOC_TYPES.find((d) => d.value === v)?.label.replace(/ \(.*\)$/, "") ?? v;

export type VerificationRequest = {
  id: string;
  user_id: string;
  legal_name: string;
  doc_type: DocType;
  doc_country: string;
  document_path: string;
  status: "pending" | "approved" | "rejected";
  decision_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  profiles?: {
    name: string;
    username: string | null;
    avatar_url: string | null;
    country: string;
    verification: string;
  } | null;
};

export async function fetchMyLatestRequest(sb: SupabaseClient, uid: string): Promise<VerificationRequest | null> {
  const { data, error } = await sb
    .from("verification_requests")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail(error);
  return data as VerificationRequest | null;
}

export async function submitVerification(
  sb: SupabaseClient,
  uid: string,
  input: { legalName: string; docType: DocType; country: string; file: File },
) {
  const path = await uploadPrivateFile(sb, ID_BUCKET, uid, input.file);
  const { error } = await sb.rpc("submit_verification_request", {
    legal: input.legalName,
    dtype: input.docType,
    country: input.country,
    doc: path,
  });
  if (error) {
    await sb.storage.from(ID_BUCKET).remove([path]); // don't leave an unsubmitted ID behind
    fail(error);
  }
}

/** Admin queue. `status` null = everything (newest first). */
export async function fetchVerificationRequests(
  sb: SupabaseClient,
  status: VerificationRequest["status"] | null = "pending",
): Promise<VerificationRequest[]> {
  let q = sb
    .from("verification_requests")
    .select("*, profiles!user_id(name, username, avatar_url, country, verification)")
    .order("created_at", { ascending: status === "pending" })
    .limit(300);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) fail(error);
  return data as VerificationRequest[];
}

/* ───────────── Contact form ───────────── */

export const CONTACT_TOPICS = [
  { value: "general", label: "General question" },
  { value: "press", label: "Press" },
  { value: "partnerships", label: "Partnerships & organisations" },
  { value: "concern", label: "Report a concern" },
] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];
export const contactTopicLabel = (v: string) => CONTACT_TOPICS.find((t) => t.value === v)?.label ?? v;

export async function sendContactMessage(
  sb: SupabaseClient,
  input: { name: string; email: string; topic: ContactTopic; message: string },
): Promise<number> {
  const { data, error } = await sb.rpc("submit_contact_message", {
    nm: input.name,
    em: input.email,
    tpc: input.topic,
    msg: input.message,
  });
  if (error) fail(error);
  return data as number;
}

export type ContactMessage = {
  id: string;
  ref: number;
  user_id: string | null;
  name: string;
  email: string;
  topic: ContactTopic;
  body: string;
  status: "new" | "resolved";
  resolved_at: string | null;
  created_at: string;
};

export const contactRef = (m: { ref: number }) => `C-${m.ref}`;

export async function fetchContactMessages(sb: SupabaseClient): Promise<ContactMessage[]> {
  const { data, error } = await sb
    .from("contact_messages")
    .select("id, ref, user_id, name, email, topic, body, status, resolved_at, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) fail(error);
  return data as ContactMessage[];
}

export async function setContactStatus(sb: SupabaseClient, id: string, status: ContactMessage["status"]) {
  const { error } = await sb.rpc("admin_set_contact_status", { mid: id, st: status });
  if (error) fail(error);
}
