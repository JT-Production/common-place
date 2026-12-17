"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, ChevronsUpDown, UserPlus } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { Icon } from "@/components/shared/icon";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

type NavItem = { label: string; href: string; icon: string };
export type NavGroup = { title?: string; items: readonly NavItem[] };

/** Section roots that should only be "active" on an exact match. */
const EXACT = new Set(["/admin", "/dashboard", "/workspace"]);

/** Merivo-style structured sidebar, shared by the social product, dashboards and admin console. */
export function Sidebar({
  groups,
  variant = "app",
  badgeFor,
}: {
  groups: NavGroup[];
  variant?: "app" | "admin";
  badgeFor?: (href: string) => number | undefined;
}) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const user = useSession((s) => (hydrated ? s.user : null));
  const isOrg = user?.accountType === "institution";

  return (
    <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col border-r bg-sidebar px-4 py-5 lg:flex">
      <div className="flex items-center justify-between px-2">
        <Logo href={variant === "admin" ? "/admin" : "/feed"} />
        {variant === "admin" && (
          <span className="rounded-full bg-lavender-soft px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase">
            Admin
          </span>
        )}
      </div>

      {variant === "app" && hydrated && (
        <Button asChild variant="lime" className="mt-6 w-full justify-center">
          {!user ? (
            <Link href="/sign-up">
              <UserPlus /> Join Commonplace
            </Link>
          ) : isOrg ? (
            <Link href="/workspace/opportunities/new">
              <Plus /> Post an opportunity
            </Link>
          ) : (
            <Link href="/create">
              <Plus /> Create
            </Link>
          )}
        </Button>
      )}

      <nav className="mt-6 flex-1 space-y-6 overflow-y-auto" aria-label={variant === "admin" ? "Admin" : "Main"}>
        {groups.map((g, gi) => (
          <div key={gi}>
            {g.title && (
              <p className="mb-2 truncate px-3 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                {g.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const active = EXACT.has(item.href)
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const badge = badgeFor?.(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                      )}
                    >
                      <Icon name={item.icon} className="size-[18px]" />
                      <span className="flex-1">{item.label}</span>
                      {!!badge && (
                        <span className="rounded-full bg-lime px-1.5 text-[11px] font-semibold text-lime-foreground tabular">
                          {badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {user ? (
        <Link
          href={variant === "admin" ? "/admin/settings" : isOrg ? "/workspace/profile" : "/profile"}
          className="mt-4 flex items-center gap-3 rounded-2xl border bg-card p-3 hover:bg-secondary"
        >
          <Avatar src={user.avatar} name={user.name} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {user.role === "admin" ? "Administrator" : isOrg ? "Institution account" : "Individual account"}
            </span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </Link>
      ) : (
        hydrated && (
          <div className="mt-4 rounded-2xl border bg-card p-4 text-sm">
            <p className="font-medium">Share your work, find support.</p>
            <p className="mt-1 text-xs text-muted-foreground">Follow people, post, raise and apply — one account.</p>
            <Button asChild variant="outline" size="sm" className="mt-3 w-full">
              <Link href="/sign-in">Sign in</Link>
            </Button>
          </div>
        )
      )}
    </aside>
  );
}
