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
export function afterAuth(user: { onboarded?: boolean; role?: string; accountType?: string }, next?: string | null) {
  let target = next ? safeNext(next) : undefined;
  // Members never get sent to the admin console (e.g. a stale `next=/admin`): it has its own sign-in page.
  if (target && isAdminPath(target) && user.role !== "admin") target = undefined;
  if (user.onboarded === false && target !== "/reset-password" && !target?.startsWith("/onboarding"))
    return withNext("/onboarding", target);
  // Organisation logins land in their workspace.
  return (
    target ?? (user.role === "admin" ? "/admin" : user.accountType === "institution" ? "/workspace" : safeNext(null))
  );
}

/**
 * Navigate after sign-in. `/admin` gets a full page load so the server sees the session cookie that was just
 * written (when the browser sends it), letting the admin layout verify the account up front.
 */
export function goAfterAuth(
  router: { push: (u: string) => void; replace: (u: string) => void },
  url: string,
  replace = false,
) {
  if (isAdminPath(url)) {
    if (replace) window.location.replace(url);
    else window.location.assign(url);
    return;
  }
  if (replace) router.replace(url);
  else router.push(url);
}

const isAdminPath = (url: string) => url === "/admin" || url.startsWith("/admin/") || url.startsWith("/admin?");
