"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Proof of purchase a creator posts after payout (MVP — see COMMONPLACE_FULFILMENT). */
export type RaiseProof = {
  /** Photos of the item and/or receipts. Demo: small data URLs kept in this browser. */
  images: string[];
  note: string;
  date: string;
};

type ProofState = {
  proofs: Record<string, RaiseProof>;
  submitProof: (raiseId: string, proof: Omit<RaiseProof, "date">) => void;
};

/**
 * Raises are still sample data until Phase 3, so proofs live in this browser too. In Phase 3 this becomes a
 * `raise_proofs` table + a storage bucket, with the same shape.
 */
export const useProofs = create<ProofState>()(
  persist(
    (set) => ({
      proofs: {},
      submitProof: (raiseId, proof) =>
        set((s) => ({ proofs: { ...s.proofs, [raiseId]: { ...proof, date: new Date().toISOString() } } })),
    }),
    { name: "cp-raise-proofs", version: 1 },
  ),
);
