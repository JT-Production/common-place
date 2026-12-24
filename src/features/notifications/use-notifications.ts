"use client";
import { notifications } from "@/mocks/notifications";
import { TODAY } from "@/lib/formatters";
import type { AppNotification } from "@/types";
import { useActivity } from "@/stores/activity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useSession } from "@/stores/session-store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { fetchNotifications, markNotificationsRead } from "@/lib/backend/social";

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

/** Real accounts: rows from `notifications` (kept fresh by the realtime channel in Providers). */
function useDbNotifications(uid: string | null) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["notifications", uid],
    queryFn: () => fetchNotifications(getSupabase()!),
    enabled: !!uid,
    staleTime: 30_000,
  });
  const mark = async (ids: string[] | "all") => {
    const sb = getSupabase();
    if (!sb) return;
    qc.setQueryData<AppNotification[]>(["notifications", uid], (old) =>
      old?.map((n) => (ids === "all" || ids.includes(n.id) ? { ...n, read: true } : n)),
    );
    try {
      await markNotificationsRead(sb, ids);
    } finally {
      void qc.invalidateQueries({ queryKey: ["notifications", uid] });
    }
  };
  const rows = q.data ?? [];
  const items = rows.length ? rows : q.isFetched ? welcome.map((n) => ({ ...n, read: true })) : [];
  return {
    items,
    markRead: (ids: string[]) => void mark(ids.filter((id) => id !== "welcome")),
    markAllRead: () => void mark("all"),
  };
}

export function useNotifications() {
  const uid = useSession((s) => (BACKEND && s.user?.authSource === "supabase" ? s.user.id : null));
  const db = useDbNotifications(uid);
  const local = useLocalNotifications();
  return uid ? db : local;
}

function useLocalNotifications() {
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
