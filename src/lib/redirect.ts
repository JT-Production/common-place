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

/** Where to send someone right after they sign in: onboarding first if unfinished, then `next`. */
export function afterAuth(user: { onboarded?: boolean }, next?: string | null) {
  const target = next ? safeNext(next) : undefined;
  if (user.onboarded === false && target !== "/reset-password" && !target?.startsWith("/onboarding"))
    return withNext("/onboarding", target);
  return target ?? safeNext(null);
}
