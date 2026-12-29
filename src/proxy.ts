import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { DEMO_MODE } from "@/config/demo";

/**
 * Refreshes the Supabase session cookie before server-rendered pages that read it (currently /admin), as
 * recommended by @supabase/ssr. It doesn't redirect: /admin decides for itself (admins see the console,
 * everyone else the separate admin sign-in page — see src/app/admin/layout.tsx).
 * Skipped in demo mode, where the session lives only in the browser.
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
  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
