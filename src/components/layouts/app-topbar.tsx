"use client";
import Link from "next/link";
import { Bell, Search } from "lucide-react";
import { LogoMark } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { UserMenu } from "./user-menu";
import { useUnreadCount } from "@/features/notifications/use-notifications";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";

export function AppTopbar({ admin }: { admin?: boolean }) {
  const unread = useUnreadCount();
  const hydrated = useHydrated();
  const user = useSession((s) => (hydrated ? s.user : null));
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-lg sm:px-6">
      <Link href={admin ? "/admin" : "/feed"} className="lg:hidden" aria-label="Home">
        <LogoMark />
      </Link>
      <Link
        href="/discover"
        className="hidden h-10 w-full max-w-sm items-center gap-2 rounded-full border bg-card px-4 text-sm text-muted-foreground hover:border-foreground/20 sm:flex"
      >
        <Search className="size-4" /> Search people, work, Raises and opportunities…
      </Link>
      <div className="ml-auto flex items-center gap-1">
        <Button asChild variant="ghost" size="icon" aria-label="Search" className="sm:hidden">
          <Link href="/discover">
            <Search />
          </Link>
        </Button>
        <ThemeToggle />
        {!admin && user && (
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label={`Notifications, ${unread} unread`}
            className="relative"
          >
            <Link href="/notifications">
              <Bell />
              {unread > 0 && (
                <span className="absolute top-2 right-2 size-2 rounded-full bg-orange ring-2 ring-background" />
              )}
            </Link>
          </Button>
        )}
        {hydrated && !user && (
          <>
            <Button asChild variant="ghost" size="sm" className="h-9">
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild variant="lime" pill size="sm" className="hidden h-9 px-4 sm:inline-flex">
              <Link href="/sign-up">Join</Link>
            </Button>
          </>
        )}
        <UserMenu />
      </div>
    </header>
  );
}
