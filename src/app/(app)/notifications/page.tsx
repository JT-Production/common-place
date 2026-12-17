"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Bell,
  CheckCheck,
  HandCoins,
  Megaphone,
  Rocket,
  Users,
  Settings,
  Briefcase,
  FileCheck2,
  Truck,
  RotateCcw,
} from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/states";
import { useNotifications } from "@/features/notifications/use-notifications";
import { relative } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { NotificationType } from "@/types";

const icons: Record<NotificationType, typeof Bell> = {
  contribution: HandCoins,
  update: Megaphone,
  raise: Rocket,
  social: Users,
  system: Bell,
  opportunity: Briefcase,
  application: FileCheck2,
  fulfilment: Truck,
  refund: RotateCcw,
};

export default function NotificationsPage() {
  const { items, markRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const list = filter === "unread" ? items.filter((n) => !n.read) : items;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Notifications"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck /> Mark all read
            </Button>
            <Button asChild variant="ghost" size="icon-sm" aria-label="Notification settings">
              <Link href="/settings?tab=notifications">
                <Settings />
              </Link>
            </Button>
          </>
        }
      />
      <div className="inline-flex rounded-full bg-secondary p-1" role="tablist">
        {(["all", "unread"] as const).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium capitalize",
              filter === f ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            {f}
            {f === "unread" && ` (${items.filter((n) => !n.read).length})`}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="New contributions, updates and messages will appear here."
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
          {list.map((n) => {
            const I = icons[n.type];
            return (
              <li key={n.id}>
                <Link
                  href={n.href ?? "#"}
                  onClick={() => markRead([n.id])}
                  className={cn(
                    "flex gap-4 p-4 transition-colors hover:bg-secondary/60 sm:p-5",
                    !n.read && "bg-lime-soft/40",
                  )}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary">
                    <I className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {n.title}
                      {!n.read && <span className="size-2 rounded-full bg-orange" aria-label="Unread" />}
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{relative(n.date)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
