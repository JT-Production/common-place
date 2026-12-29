import { createSupabaseServerClient } from "./server";

/**
 * Server-side admin check for /admin (used when demo mode is off): verifies the session with Supabase Auth
 * and reads `profiles.role`. Returns `true` only for a verified admin.
 *
 * Anything else falls through to `AdminAccess`, which shows the separate admin sign-in page. That also covers
 * signed-in admins whose session cookie didn't reach the server (some browsers and embedded previews don't send
 * it): the browser re-checks the session and role itself.
 */
export async function isServerAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle<{ role: string }>();
  return data?.role === "admin";
}
