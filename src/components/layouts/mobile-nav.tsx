"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, Home, Plus, Rocket, Trophy } from "lucide-react";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getInstitution } from "@/mocks/institutions";
import { cn } from "@/lib/utils";

/**
 * Floating pill bottom nav (mobile only). Holds the main destinations: Home, Opportunities, Raises and the
 * Leaderboard, plus Create in the middle. Search (→ Discover), notifications and the profile menu live in the
 * top bar on every screen size, so they don't need a slot here.
 */
export function MobileNav() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const user = useSession((s) => (hydrated ? s.user : null));
  const org = user?.accountType === "institution" ? getInstitution(user.orgId ?? "") : undefined;
  const items = [
    { href: "/feed", label: "Home", Icon: Home },
    { href: "/opportunities", label: "Opportunities", Icon: Briefcase },
    {
      href: !user ? "/sign-up?next=%2Fcreate" : org ? "/workspace/opportunities/new" : "/create",
      match: "/create",
      label: org ? "Post an opportunity" : "Create",
      Icon: Plus,
      primary: true,
    },
    { href: "/raises", label: "Raises", Icon: Rocket },
    { href: "/leaderboard", label: "Leaderboard", Icon: Trophy },
  ];
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 px-2.5 pb-[max(env(safe-area-inset-bottom),10px)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-md items-center justify-between rounded-[28px] bg-[#141414] p-1 text-white shadow-2xl ring-1 ring-white/10 dark:bg-[#202320]">
        {items.map(({ href, label, Icon, primary, ...rest }) => {
          const base = ("match" in rest ? rest.match : href.split("?")[0]) as string;
          const active = pathname === base || pathname.startsWith(`${base}/`);
          return (
            <li key={href} className={primary ? "shrink-0" : "min-w-0 flex-auto"}>
              <Link
                href={href}
                aria-label={primary ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center transition-colors",
                  primary
                    ? "mx-0.5 size-12 rounded-full bg-lime text-[#141414] active:scale-95"
                    : cn(
                        "h-12 gap-1 rounded-[22px] px-0.5",
                        active ? "bg-white/15 text-white" : "text-white/60 hover:text-white",
                      ),
                )}
              >
                <Icon className={cn("size-5 shrink-0", active && !primary && "text-lime")} />
                {!primary && (
                  <span className="w-full truncate px-1 text-center text-[10px] leading-none font-medium tracking-[-0.01em] max-[349px]:sr-only">
                    {label}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
