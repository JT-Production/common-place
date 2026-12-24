"use client";
import { useEffect, useState } from "react";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { useSession } from "@/stores/session-store";
import { useSaved } from "@/stores/saved-store";
import { useActivity } from "@/stores/activity-store";
import { useDraft } from "@/stores/draft-store";
import { useSocial } from "@/stores/social-store";
import { useOpportunities } from "@/stores/opportunity-store";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getSupabase } from "@/lib/supabase/client";
import { loadAppUser } from "@/lib/supabase/auth";
import { DEMO_MODE } from "@/config/demo";
import { BACKEND } from "@/config/backend";
import { onToggleSynced, startUserStateSync } from "@/lib/backend/sync";

/**
 * Rehydrate persisted stores after mount so server and first client render match, then keep the
 * session store in step with Supabase Auth (sign-in/out in other tabs, expiry, profile reloads).
 */
function StoreHydrator() {
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let active = true;
    void (async () => {
      await useSession.persist.rehydrate();
      // Outside demo mode only real (Supabase) accounts may be signed in: drop leftover demo personas.
      const restored = useSession.getState().user;
      if (!DEMO_MODE && restored && restored.authSource !== "supabase") useSession.setState({ user: null });
      await Promise.all([
        useSaved.persist.rehydrate(),
        useActivity.persist.rehydrate(),
        useDraft.persist.rehydrate(),
        useSocial.persist.rehydrate(),
        useOpportunities.persist.rehydrate(),
        useOpportunityFeed.persist.rehydrate(),
      ]);
      // Real accounts: replace saves/follows/likes/bookmarks with the user's database rows.
      const stopSync = startUserStateSync();

      const sb = getSupabase();
      if (!sb || !active) return stopSync();
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        // Defer Supabase calls out of the callback (calling the client inside it can deadlock).
        setTimeout(async () => {
          const { user, setAuthUser } = useSession.getState();
          if (!session) {
            // Session ended (signed out here or in another tab, or expired). Demo personas are unaffected.
            if (user?.authSource === "supabase") useSession.setState({ user: null });
            return;
          }
          if (event === "TOKEN_REFRESHED" && user?.id === session.user.id) return;
          const appUser = await loadAppUser(sb, session.user, user);
          if (active) setAuthUser(appUser);
        }, 0);
      });
      unsubscribe = () => {
        data.subscription.unsubscribe();
        stopSync();
      };
    })();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 } } }),
  );
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <StoreHydrator />
        <SyncedInvalidation client={queryClient} />
        <NotificationsRealtime client={queryClient} />
        {children}
        <ThemedToaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

/** Refresh post/profile counts after a like, repost or follow is written. */
function SyncedInvalidation({ client }: { client: QueryClient }) {
  useEffect(
    () =>
      onToggleSynced((kind, id) => {
        if (kind === "like" || kind === "repost") void client.invalidateQueries({ queryKey: ["posts"] });
        if (kind === "likeComment" || id === "*") void client.invalidateQueries({ queryKey: ["comments"] });
        if (kind === "followPerson") void client.invalidateQueries({ queryKey: ["profile"] });
        if (kind === "saveOpportunity") void client.invalidateQueries({ queryKey: ["feed-metrics"] });
      }),
    [client],
  );
  return null;
}

/** One realtime channel per signed-in account: new notifications refresh the bell and the inbox instantly. */
function NotificationsRealtime({ client }: { client: QueryClient }) {
  const uid = useSession((s) => (BACKEND && s.user?.authSource === "supabase" ? s.user.id : null));
  useEffect(() => {
    const sb = uid ? getSupabase() : null;
    if (!sb || !uid) return;
    const channel = sb
      .channel(`notifications:${uid}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
        () => void client.invalidateQueries({ queryKey: ["notifications", uid] }),
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [uid, client]);
  return null;
}

function ThemedToaster() {
  const hydrated = useHydrated();
  if (!hydrated) return null;
  return (
    <Toaster
      position="top-center"
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !border !border-border !bg-popover !text-popover-foreground !shadow-lg",
          description: "!text-muted-foreground",
        },
      }}
    />
  );
}
