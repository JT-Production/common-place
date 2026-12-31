"use client";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BACKEND, isUuid } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { fetchStarConfig, fetchStarEvents, fetchStarTotals, sendStarHeartbeat } from "@/lib/backend/stars";
import { useSession } from "@/stores/session-store";

export const starKeys = {
  config: ["stars", "config"] as const,
  totals: (id: string) => ["stars", "totals", id] as const,
  events: (id: string) => ["stars", "events", id] as const,
};

export function useStarConfig(enabled = true) {
  return useQuery({
    queryKey: starKeys.config,
    queryFn: () => fetchStarConfig(getSupabase()!),
    enabled: BACKEND && enabled,
    staleTime: 5 * 60_000,
  });
}

/**
 * Score + radar axes. Awards are written in the same database transaction as the action, so a fresh read is all
 * that's needed: refetch on mount and focus, and (for your own card) every minute while you're looking at it.
 */
export function useStarTotals(userId: string | undefined, own = false) {
  return useQuery({
    queryKey: starKeys.totals(userId ?? ""),
    queryFn: () => fetchStarTotals(getSupabase()!, userId!),
    enabled: BACKEND && !!userId && isUuid(userId),
    staleTime: 15_000,
    refetchOnMount: "always",
    refetchInterval: own ? 60_000 : false,
  });
}

export function useStarEvents(userId: string | undefined, enabled: boolean, limit = 8) {
  return useQuery({
    queryKey: [...starKeys.events(userId ?? ""), limit],
    queryFn: () => fetchStarEvents(getSupabase()!, userId!, limit),
    enabled: BACKEND && enabled && !!userId && isUuid(userId),
    staleTime: 15_000,
    refetchOnMount: "always",
  });
}

const BEAT_MS = 60_000;
const IDLE_MS = 60_000;

/**
 * Counts active time for the "Show up" stars. A beat is sent at most once a minute, only while the tab is visible
 * AND the member pressed a key, clicked, tapped or scrolled in the last minute — so idle or background tabs,
 * refreshes and repeated opens add nothing. The server enforces its own 50-second spacing too.
 */
export function useStarHeartbeat() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  const uid =
    user?.authSource === "supabase" && user.accountType !== "institution" && user.role !== "admin" ? user.id : null;

  useEffect(() => {
    if (!BACKEND || !uid) return;
    const sb = getSupabase();
    if (!sb) return;
    let lastInput = 0;
    let lastBeat = 0;
    let sending = false;
    const onInput = () => {
      lastInput = Date.now();
      // First interaction of a session counts straight away (the "active day"), then once a minute.
      if (Date.now() - lastBeat >= BEAT_MS) void beat();
    };
    const beat = async () => {
      if (sending || document.visibilityState !== "visible") return;
      if (Date.now() - lastInput > IDLE_MS) return;
      sending = true;
      lastBeat = Date.now();
      const r = await sendStarHeartbeat(sb);
      sending = false;
      if (r?.credited) void qc.invalidateQueries({ queryKey: ["stars"], refetchType: "active" });
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
    const timer = window.setInterval(() => void beat(), BEAT_MS);
    return () => {
      events.forEach((e) => window.removeEventListener(e, onInput));
      window.clearInterval(timer);
    };
  }, [uid, qc]);
}

/** Mounted once in the app shell. */
export function StarHeartbeat() {
  useStarHeartbeat();
  return null;
}
