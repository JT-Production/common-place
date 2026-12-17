import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

/**
 * Browser Supabase client (singleton). Returns `null` when the env vars are missing, so the app
 * still runs as a pure demo. The session lives in cookies, shared with `server.ts` route handlers.
 * Call it only from event handlers and effects, never during render.
 */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  // Referenced directly so Next.js inlines them at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client =
    url && key && typeof window !== "undefined"
      ? createBrowserClient(url, key, { cookieOptions: cookieOptions() })
      : null;
  return client;
}

/**
 * The session lives in cookies. Supabase's default (`SameSite=Lax`) cookies are silently dropped when the
 * site runs inside a cross-site iframe (e.g. a hosted preview panel), so sign-in would appear to work
 * while every database request went out as a signed-out visitor. When framed over HTTPS, use
 * partitioned `SameSite=None` cookies instead, which browsers allow in embedded contexts.
 */
function cookieOptions() {
  return isFramed() && window.location.protocol === "https:"
    ? { sameSite: "none" as const, secure: true, partitioned: true }
    : undefined;
}

export const isSupabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** True when the site is running inside another site's iframe (e.g. a hosted preview panel). */
export function isFramed() {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true; // cross-origin parent: accessing window.top throws
  }
}
