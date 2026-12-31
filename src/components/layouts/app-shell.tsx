"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { needsOnboarding, requiresOnboarding, withNext } from "@/lib/redirect";
import { Sidebar, type NavGroup } from "./sidebar";
import { AppTopbar } from "./app-topbar";
import { MobileNav } from "./mobile-nav";
import { adminNav, appNav, appNavSecondary, socialNav, workspaceNav } from "@/config/navigation";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useUnreadCount } from "@/features/notifications/use-notifications";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/shared/states";
import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";
import { raises } from "@/mocks/raises";
import { reports } from "@/mocks/admin";
import { DEMO_MODE } from "@/config/demo";
import { useMyOrg, useOrgInbox } from "@/features/workspace/use-org-data";
import type { Institution } from "@/types";
import { applications } from "@/mocks/applications";
import { opportunitiesByOrg } from "@/mocks/opportunities";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/types";
import { BACKEND } from "@/config/backend";
import { useAdminRaiseQueue } from "@/features/raises/use-raises";
import { StarHeartbeat } from "@/features/stars/use-stars";

/**
 * One shell for the whole signed-in product (and public social pages).
 * Guards here are UI-only (simulated session). In production, protect routes in
 * middleware/server components with Supabase Auth and enforce data access with RLS.
 *
 * - social:    feed, discover, profiles, raises, opportunities — browsable signed out
 * - app:       individual dashboard + shared account pages — needs an account
 * - workspace: institution workspace — needs an institution account
 * - admin:     admin console — needs the (simulated) admin role
 */
export type ShellVariant = "social" | "app" | "workspace" | "admin";

const pendingReviews = raises.filter((r) => r.status === "pending").length || undefined;
const openReports = reports.filter((r) => r.status === "open" || r.status === "investigating").length || undefined;
const pendingExtensions = raises.filter((r) => r.extensionRequest?.status === "pending").length || undefined;
const awaitingVendor = raises.filter((r) => r.fulfilment?.stage === "vendor_assignment").length || undefined;
/** MVP: funded Raises whose proof hasn't been accepted yet (awaiting, posted or overdue). */
const proofsToReview =
  raises.filter(
    (r) => r.fulfilment && !["awaiting_target", "fulfilled", "refunding", "refunded"].includes(r.fulfilment.stage),
  ).length || undefined;

function groupsFor(variant: ShellVariant, user: User | null, org?: Institution): NavGroup[] {
  if (variant === "admin" && user?.role === "admin") {
    const titles = ["Console", "People", "Finance", "Safety", "Platform"];
    return titles.map((t) => ({ title: t, items: adminNav.filter((i) => i.group === t) }));
  }
  if (!user) return [{ items: socialNav.filter((i) => i.href !== "/notifications" && i.href !== "/profile") }];
  if (user.accountType === "institution") {
    const social = socialNav.map((i) =>
      i.href === "/profile" ? { ...i, href: org ? `/org/${org.slug}` : "/workspace/profile" } : i,
    );
    return [
      { items: social },
      { title: org?.name ?? "Workspace", items: workspaceNav },
      { title: "Account", items: appNavSecondary },
    ];
  }
  const social = user.role === "admin" ? socialNav.filter((i) => i.href !== "/profile") : socialNav;
  return [
    { items: social },
    ...(user.role === "admin" ? [] : [{ title: "Your dashboard", items: appNav }]),
    { title: "Account", items: appNavSecondary },
  ];
}

export function AppShell({ children, variant = "app" }: { children: React.ReactNode; variant?: ShellVariant }) {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const unread = useUnreadCount();
  // Real-DB mode: admin queue badges come from the database, not the demo world.
  const liveQueue = useAdminRaiseQueue(variant === "admin" && user?.role === "admin");
  const { org: myOrg } = useMyOrg();
  const orgInbox = useOrgInbox();
  const pathname = usePathname();
  const router = useRouter();
  const sessionUser = hydrated ? user : null;

  // Creating a Raise needs an account *and* a finished profile:
  // signed out → sign-up, signed up but not onboarded → onboarding. Both return here afterwards.
  const gated = requiresOnboarding(pathname);
  let redirectTo: string | null = null;
  if (hydrated && gated) {
    redirectTo = !user
      ? withNext("/sign-up", pathname)
      : needsOnboarding(user)
        ? withNext("/onboarding", pathname)
        : null;
  }
  // Institutions have their own workspace instead of the individual overview.
  if (hydrated && user?.accountType === "institution") {
    if (pathname === "/dashboard") redirectTo = "/workspace";
    else if (pathname === "/profile" || pathname === "/profile/edit") redirectTo = "/workspace/profile";
    else if (pathname === "/create-raise" || pathname === "/my-raises") redirectTo = "/workspace";
  }
  // Admins don't have a member dashboard (their nav has no "Your dashboard" group): send them to the console.
  if (hydrated && user?.role === "admin" && pathname === "/dashboard") redirectTo = "/admin";
  // The workspace is for institution accounts only.
  if (hydrated && user && variant === "workspace" && user.accountType !== "institution")
    redirectTo = user.role === "admin" ? "/admin/institutions" : "/dashboard";
  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  const groups = groupsFor(variant, sessionUser, sessionUser?.accountType === "institution" ? myOrg : undefined);
  const orgId = sessionUser?.orgId;
  const newApplications = BACKEND
    ? orgInbox
    : orgId
      ? applications.filter(
          (a) => a.status === "submitted" && opportunitiesByOrg(orgId).some((o) => o.id === a.opportunityId),
        ).length || undefined
      : undefined;

  let content = children;
  const needsAccount = variant !== "social";
  if (needsAccount && (!hydrated || redirectTo))
    content = (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  else if (needsAccount && !user)
    content = (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-2xl font-semibold">Sign in to continue</h1>
        <p className="mt-2 text-muted-foreground">This area is for signed-in members.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href={withNext("/sign-in", pathname)}>
              <LogIn /> {DEMO_MODE ? "Sign in (demo)" : "Sign in"}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={withNext("/sign-up", pathname)}>
              <UserPlus /> Create an account
            </Link>
          </Button>
        </div>
      </div>
    );
  else if (variant === "admin" && user?.role !== "admin")
    content = (
      <PermissionDenied
        className="mx-auto max-w-lg"
        action={
          <Button asChild variant="outline">
            <Link href={withNext("/sign-in", pathname)}>{DEMO_MODE ? "Sign in as demo admin" : "Sign in"}</Link>
          </Button>
        }
      />
    );
  else if (variant === "workspace" && user?.accountType !== "institution")
    content = (
      <PermissionDenied
        className="mx-auto max-w-lg"
        title="This is the institution workspace"
        description="Organisations manage opportunities and review applications here. Institution accounts are chosen at sign-up and verified before publishing (simulated)."
        action={
          <Button asChild variant="outline">
            <Link href={withNext("/sign-in", pathname)}>Sign in as demo institution</Link>
          </Button>
        }
      />
    );

  const badges: Record<string, number | undefined> = {
    "/notifications": sessionUser ? unread : undefined,
    "/admin/raises": BACKEND ? liveQueue.reviews : pendingReviews,
    "/admin/reports": BACKEND ? liveQueue.reports : openReports,
    ...(BACKEND
      ? {
          "/admin/support": liveQueue.tickets,
          "/admin/verification": liveQueue.verification,
          "/admin/institutions": liveQueue.institutions,
        }
      : {}),
    "/admin/extensions": BACKEND ? liveQueue.extensions : pendingExtensions,
    "/admin/fulfilment": BACKEND ? undefined : COMMONPLACE_FULFILMENT ? awaitingVendor : proofsToReview,
    "/workspace/applications": newApplications,
  };

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <Sidebar
        groups={groups}
        variant={variant === "admin" && user?.role === "admin" ? "admin" : "app"}
        badgeFor={(h) => badges[h]}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar admin={variant === "admin"} />
        <main id="main" className="flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-12">
          <div className="mx-auto max-w-[1240px]">{content}</div>
        </main>
      </div>
      {variant !== "admin" && <MobileNav />}
      {variant !== "admin" && <StarHeartbeat />}
    </div>
  );
}
