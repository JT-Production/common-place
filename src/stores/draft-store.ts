"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RaiseDraft } from "@/features/raises/schemas";

/** Raise creation draft. Persisted so users can leave and resume (PRD: save & resume draft). */
type DraftState = {
  draft: Partial<RaiseDraft>;
  step: number;
  savedAt: string | null;
  /** Real-DB mode: id of the server-side draft this local copy mirrors. */
  raiseId: string | null;
  setRaiseId: (id: string | null) => void;
  save: (patch: Partial<RaiseDraft>, step?: number) => void;
  reset: () => void;
};

export const useDraft = create<DraftState>()(
  persist(
    (set) => ({
      draft: {},
      step: 0,
      savedAt: null,
      raiseId: null,
      setRaiseId: (raiseId) => set({ raiseId }),
      save: (patch, step) =>
        set((s) => ({ draft: { ...s.draft, ...patch }, step: step ?? s.step, savedAt: new Date().toISOString() })),
      reset: () => set({ draft: {}, step: 0, savedAt: null, raiseId: null }),
    }),
    { name: "cp-raise-draft", skipHydration: true },
  ),
);
