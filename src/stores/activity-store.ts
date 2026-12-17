"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Contribution } from "@/types";

/**
 * Locally-recorded demo activity: simulated contributions and read notifications.
 * Only non-sensitive demo data — no card numbers or credentials are ever stored.
 */
type ActivityState = {
  contributions: Contribution[];
  readNotifications: string[];
  addContribution: (c: Contribution) => void;
  markRead: (ids: string[]) => void;
};

export const useActivity = create<ActivityState>()(
  persist(
    (set) => ({
      contributions: [],
      readNotifications: ["n5", "n7"],
      addContribution: (c) => set((s) => ({ contributions: [c, ...s.contributions] })),
      markRead: (ids) => set((s) => ({ readNotifications: Array.from(new Set([...s.readNotifications, ...ids])) })),
    }),
    { name: "cp-activity", skipHydration: true },
  ),
);
