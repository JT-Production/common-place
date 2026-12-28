/**
 * Only allow same-site relative paths as post-auth redirect targets
 * (prevents open redirects like `?next=//evil.com` or `?next=https://…`).
 */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** Append `?next=` to a path when a target is present. */
export function withNext(path: string, next: string | null | undefined) {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

/** Routes that need a signed-in account with a finished onboarding profile. */
export const ONBOARDING_REQUIRED = ["/create-raise", "/create", "/applications"];
export const requiresOnboarding = (pathname: string) =>
  ONBOARDING_REQUIRED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
  /^\/opportunities\/[^/]+\/apply$/.test(pathname);

export const needsOnboarding = (user: { onboarded?: boolean } | null | undefined) => user?.onboarded === false;

/**
 * Where to send someone right after they sign in: onboarding first if unfinished, then `next`.
 * With no `next`, admins go to the admin console and everyone else to their dashboard.
 */
export function afterAuth(user: { onboarded?: boolean; role?: string }, next?: string | null) {
  const target = next ? safeNext(next) : undefined;
  if (user.onboarded === false && target !== "/reset-password" && !target?.startsWith("/onboarding"))
    return withNext("/onboarding", target);
  return target ?? (user.role === "admin" ? "/admin" : safeNext(null));
}

/**
 * Navigate after sign-in. `/admin` is guarded on the server (src/proxy.ts + the admin layout), so it gets a full
 * page load: the request then carries the session cookie that was just written, and no redirect to sign-in cached
 * by the client router from a signed-out visit can be replayed.
 */
export function goAfterAuth(
  router: { push: (u: string) => void; replace: (u: string) => void },
  url: string,
  replace = false,
) {
  if (url === "/admin" || url.startsWith("/admin/") || url.startsWith("/admin?")) {
    if (replace) window.location.replace(url);
    else window.location.assign(url);
    return;
  }
  if (replace) router.replace(url);
  else router.push(url);
}
