import type { AuthError, PostgrestError, SupabaseClient, User as AuthUser } from "@supabase/supabase-js";
import { toUsername } from "@/lib/username";
import type { User } from "@/types";

/** A row of `public.profiles` (see supabase/migrations/0001_profiles.sql). */
export type ProfileRow = {
  id: string;
  account_type: "individual" | "institution";
  name: string;
  username: string | null;
  headline: string | null;
  location: string | null;
  country: string;
  bio: string | null;
  avatar_url: string | null;
  interests: string[];
  details: NonNullable<User["profile"]>;
  onboarded: boolean;
  verification: User["verification"];
  status: User["status"];
  role: "member" | "admin";
  created_at: string;
};

/** Columns the browser is allowed to write (mirrors the GRANTs in the migration). */
export type ProfileWrite = Partial<
  Pick<
    ProfileRow,
    | "name"
    | "username"
    | "headline"
    | "location"
    | "country"
    | "bio"
    | "avatar_url"
    | "interests"
    | "details"
    | "onboarded"
  >
>;

/**
 * Map a Supabase auth user + profile row to the app's `User`. Organisation logins (account_type 'institution')
 * also carry their organisation's id, name and verification (see 0007_orgs_verification.sql).
 */
export function toAppUser(
  auth: AuthUser,
  row: ProfileRow | null,
  org?: { id: string; name: string; verification: User["verification"] } | null,
): User {
  const name = row?.name || (auth.user_metadata?.name as string | undefined) || auth.email?.split("@")[0] || "Member";
  return {
    id: auth.id,
    authSource: "supabase",
    name,
    email: auth.email ?? "",
    username: row?.username ?? toUsername(name),
    avatar: row?.avatar_url ?? "",
    // Set by an admin in SQL (see supabase/migrations/0002_phase0.sql). The browser can't change it.
    role: row?.role === "admin" ? "admin" : "member",
    accountType: row?.account_type === "institution" ? "institution" : "individual",
    ...(row?.account_type === "institution" && org ? { orgId: org.id, orgName: org.name } : {}),
    // Organisations show their organisation's verification; individuals their identity check.
    verification: (row?.account_type === "institution" ? org?.verification : row?.verification) ?? "unverified",
    status: row?.status ?? "active",
    country: row?.country ?? "",
    joinedAt: row?.created_at ?? auth.created_at,
    onboarded: row?.onboarded ?? false,
    // Real accounts never show seeded demo history.
    newAccount: true,
    headline: row?.headline ?? undefined,
    location: row?.location ?? undefined,
    bio: row?.bio ?? undefined,
    interests: row?.interests ?? [],
    profile: {
      ...(row?.details ?? {}),
      ...(row?.headline ? { headline: row.headline } : {}),
      ...(row?.location ? { location: row.location } : {}),
      ...(row?.bio ? { bio: row.bio } : {}),
    },
  };
}

/**
 * Load the profile for an auth user. If the profile can't be read (e.g. the migration hasn't
 * been run yet) it falls back to `fallback` or a minimal user built from auth metadata.
 */
export async function loadAppUser(sb: SupabaseClient, auth: AuthUser, fallback?: User | null): Promise<User> {
  const { data, error } = await sb.from("profiles").select("*").eq("id", auth.id).maybeSingle<ProfileRow>();
  if (error) {
    console.warn("[supabase] could not load profile:", error.message);
    return fallback?.id === auth.id ? fallback : toAppUser(auth, null);
  }
  if (data?.account_type !== "institution") return toAppUser(auth, data);
  const org = await sb
    .from("organisations")
    .select("id, name, verification")
    .eq("owner_id", auth.id)
    .maybeSingle<{ id: string; name: string; verification: User["verification"] }>();
  if (org.error) console.warn("[supabase] could not load organisation:", org.error.message);
  return toAppUser(auth, data, org.data);
}

/**
 * Update the signed-in user's own profile (the row is created by the sign-up trigger). Falls back to
 * an insert if the row is missing. Returns a user-facing error message, or null on success.
 */
export async function saveProfile(sb: SupabaseClient, id: string, patch: ProfileWrite): Promise<string | null> {
  // Without a stored session the request would go out as a signed-out visitor and Postgres would
  // answer "permission denied". Catch that here with a message the user can act on.
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (!session || session.user.id !== id) return SESSION_LOST;
  const { data, error } = await sb.from("profiles").update(patch).eq("id", id).select("id");
  if (error) return profileErrorMessage(error);
  if (data.length) return null;
  const inserted = await sb.from("profiles").insert({ id, ...patch });
  return inserted.error ? profileErrorMessage(inserted.error) : null;
}

export const SESSION_LOST = "Your sign-in session was lost. Please sign in again to save.";

export function profileErrorMessage(error: PostgrestError): string {
  if (error.code === "42501") return SESSION_LOST;
  if (error.code === "23505") return "That username is already taken.";
  if (error.code === "23514") return "One of the fields isn't in the allowed format.";
  if (error.code === "PGRST205" || error.code === "42P01")
    return "The profiles table doesn't exist yet. Run supabase/migrations/0001_profiles.sql in the Supabase SQL editor.";
  return error.message;
}

/** Friendlier copy for common Supabase Auth errors. */
export function authErrorMessage(error: AuthError | Error): string {
  const code = "code" in error ? error.code : undefined;
  const msg = error.message.toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials"))
    return "Incorrect email or password.";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Please confirm your email first — check your inbox for the link.";
  if (code === "user_already_exists" || msg.includes("already registered"))
    return "An account with this email already exists. Sign in instead.";
  if (code === "weak_password") return "That password is too weak. Try a longer one with a mix of characters.";
  if (code === "same_password") return "Choose a password you haven't used for this account.";
  if (code === "over_email_send_rate_limit" || msg.includes("rate limit"))
    return "Too many emails were sent recently. Please wait a few minutes and try again.";
  if (code === "otp_expired" || msg.includes("expired")) return "That code or link has expired. Request a new one.";
  return error.message;
}

/** Where Supabase email links should land: our callback, which then forwards to `next`. */
export const authRedirect = (next: string) =>
  `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
