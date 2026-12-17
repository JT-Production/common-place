"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type SavedState = {
  ids: string[];
  following: string[];
  toggle: (id: string) => boolean;
  toggleFollow: (creatorId: string) => boolean;
};

/** Saved Raises + followed creators. Persisted locally for the demo; move to a `saved_raises` table later. */
export const useSaved = create<SavedState>()(
  persist(
    (set, get) => ({
      ids: ["r1", "r2", "r6"],
      following: ["c3", "c4", "c1"],
      toggle: (id) => {
        const on = !get().ids.includes(id);
        set({ ids: on ? [...get().ids, id] : get().ids.filter((x) => x !== id) });
        return on;
      },
      toggleFollow: (cid) => {
        const on = !get().following.includes(cid);
        set({ following: on ? [...get().following, cid] : get().following.filter((x) => x !== cid) });
        return on;
      },
    }),
    { name: "cp-saved", skipHydration: true },
  ),
);
