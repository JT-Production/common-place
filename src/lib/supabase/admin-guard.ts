import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "./server";

/**
 * Server-side gate for /admin (used when demo mode is off). Verifies the session with Supabase Auth and
 * checks `profiles.role = 'admin'`. Signed-in non-admins get a 404 so the console isn't advertised.
 *
 * Returns `null` when the request carried no session cookie: some browsers and embedded previews don't
 * send it even though the visitor is signed in. The caller then falls back to `ClientAdminGate`, which runs
 * the same check in the browser (redirecting to sign-in if there really is no session).
 */
export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle<{ role: string }>();
  if (data?.role !== "admin") notFound();
  return user;
}
