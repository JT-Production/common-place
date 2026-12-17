"use client";
import { notifications } from "@/mocks/notifications";
import { TODAY } from "@/lib/formatters";
import type { AppNotification } from "@/types";
import { useActivity } from "@/stores/activity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useSession } from "@/stores/session-store";

/** New (locally signed-up) accounts have no seeded history — just a welcome. */
const welcome: AppNotification[] = [
  {
    id: "welcome",
    type: "system",
    title: "Welcome to Commonplace",
    body: "Your profile is set up. Follow people, share your work, or explore opportunities.",
    date: TODAY.toISOString(),
    href: "/discover",
  },
];

export function useNotifications() {
  const read = useActivity((s) => s.readNotifications);
  const markRead = useActivity((s) => s.markRead);
  const hydrated = useHydrated();
  const isInstitution = useSession((s) => s.user?.accountType === "institution");
  const isIndividualPersona = useSession((s) => Boolean(s.user?.creatorId));
  const isNew = Boolean(useSession((s) => s.user?.newAccount));
  const visible = isNew
    ? welcome
    : notifications.filter((n) =>
        !n.audience ? true : n.audience === "institution" ? isInstitution : isIndividualPersona,
      );
  const items = visible.map((n) => ({ ...n, read: hydrated ? read.includes(n.id) : true }));
  return { items, markRead, markAllRead: () => markRead(visible.map((n) => n.id)) };
}

export function useUnreadCount() {
  return useNotifications().items.filter((n) => !n.read).length;
}
