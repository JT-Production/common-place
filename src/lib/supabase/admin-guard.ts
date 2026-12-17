import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "./server";

/**
 * Server-side gate for /admin (used when demo mode is off). Verifies the session with Supabase Auth
 * and checks `profiles.role = 'admin'` before any admin page renders. Non-admins get a 404 so the
 * console's existence isn't advertised.
 */
export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/admin");
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle<{ role: string }>();
  if (data?.role !== "admin") notFound();
  return user;
}
