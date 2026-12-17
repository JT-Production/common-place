"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Compass, Home, Plus, UserRound, LogIn } from "lucide-react";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getInstitution } from "@/mocks/institutions";
import { cn } from "@/lib/utils";

/** Floating pill bottom nav (donation + job app references). Mobile only. */
export function MobileNav() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const user = useSession((s) => (hydrated ? s.user : null));
  const org = user?.accountType === "institution" ? getInstitution(user.orgId ?? "") : undefined;
  const items = [
    { href: "/feed", label: "Home", Icon: Home },
    { href: "/discover", label: "Discover", Icon: Compass },
    {
      href: !user ? "/sign-up?next=%2Fcreate" : org ? "/workspace/opportunities/new" : "/create",
      match: "/create",
      label: org ? "Post an opportunity" : "Create",
      Icon: Plus,
      primary: true,
    },
    user
      ? { href: "/notifications", label: "Notifications", Icon: Bell }
      : { href: "/sign-in", label: "Sign in", Icon: LogIn },
    {
      href: !user
        ? "/sign-up"
        : org
          ? `/org/${org.slug}`
          : user.accountType === "institution"
            ? "/workspace"
            : "/profile",
      label: "Profile",
      Icon: UserRound,
    },
  ];
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-sm items-center justify-between rounded-full bg-[#141414] p-1.5 text-white shadow-2xl ring-1 ring-white/10 dark:bg-[#202320]">
        {items.map(({ href, label, Icon, primary, ...rest }) => {
          const base = ("match" in rest ? rest.match : href.split("?")[0]) as string;
          const active = pathname === base || pathname.startsWith(`${base}/`);
          return (
            <li key={label}>
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex size-12 items-center justify-center rounded-full transition-colors",
                  primary ? "bg-lime text-[#141414]" : active ? "bg-white/15" : "text-white/60 hover:text-white",
                )}
              >
                <Icon className="size-5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
