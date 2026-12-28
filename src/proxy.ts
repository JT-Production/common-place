import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { DEMO_MODE } from "@/config/demo";

/**
 * Refreshes the Supabase session cookie before server-rendered pages that read it (currently /admin),
 * as recommended by @supabase/ssr, and answers /admin with a 404 for signed-in non-admins. Skipped in demo mode: the preview runs inside a cross-site iframe,
 * where cookies set by the server are dropped and a server-side refresh would desync the browser's session.
 * Extend `matcher` when more pages read user data on the server.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (DEMO_MODE || !url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  // Validates the JWT and refreshes it if expired. Don't put code between client creation and this call.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  // Fast, correctly-coded answers for /admin (the admin layout re-checks on render as the real guard).
  // No session cookie on this request. Don't bounce to sign-in here: some browsers and embedded previews
  // don't send the cookie even when the visitor is signed in, which would loop sign-in → /admin → sign-in.
  // The admin layout falls back to a browser-side check (ClientAdminGate) that redirects if truly signed out.
  if (!userId) return response;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") {
    return withCookies(NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 }), response);
  }
  return response;
}

/** Carries refreshed session cookies over to a redirect/rewrite response. */
function withCookies(target: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((c) => target.cookies.set(c));
  return target;
}

export const config = { matcher: ["/admin/:path*"] };
