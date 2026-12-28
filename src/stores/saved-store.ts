"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistToggle } from "@/lib/backend/sync";

type SavedState = {
  ids: string[];
  following: string[];
  toggle: (id: string) => boolean;
  toggleFollow: (creatorId: string) => boolean;
};

/** Saved Raises (synced to `raise_saves`) + followed people (synced to `follows`) when BACKEND is on. */
export const useSaved = create<SavedState>()(
  persist(
    (set, get) => ({
      ids: ["r1", "r2", "r6"],
      following: ["c3", "c4", "c1"],
      toggle: (id) => {
        const on = !get().ids.includes(id);
        const flip = (want: boolean) =>
          set({ ids: want ? [...new Set([...get().ids, id])] : get().ids.filter((x) => x !== id) });
        flip(on);
        persistToggle("saveRaise", id, on, () => flip(!on));
        return on;
      },
      toggleFollow: (cid) => {
        const on = !get().following.includes(cid);
        const flipFollow = (want: boolean) =>
          set({ following: want ? [...new Set([...get().following, cid])] : get().following.filter((x) => x !== cid) });
        flipFollow(on);
        persistToggle("followPerson", cid, on, () => flipFollow(!on));
        return on;
      },
    }),
    { name: "cp-saved", skipHydration: true },
  ),
);
