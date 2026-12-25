"use client";
import { PROOF_DEADLINE_DAYS, type PayoutStage } from "@/config/fulfilment";
import { useAdmin } from "@/stores/admin-store";
import { useProofs, type RaiseProof } from "@/stores/proof-store";
import type { Raise } from "@/types";

export type PayoutState = {
  stage: PayoutStage;
  paidAt?: string;
  proofDue?: string;
  proof?: RaiseProof;
  /** Reason given by an admin when flagging. */
  flagReason?: string;
};

const DAY = 86_400_000;

/**
 * Where a Raise is in the MVP payout flow: funded → paid out → proof posted → proof checked.
 * Seeded raises map their old fulfilment timeline onto it (the day the target was reached = payout day;
 * delivered/fulfilled = proof posted/checked) so the demo has every state.
 */
export function payoutState(
  raise: Raise,
  local: RaiseProof | undefined,
  decision: string | undefined,
  flagReason: string | undefined,
  now = Date.now(),
): PayoutState {
  const f = raise.fulfilment;
  if (f && (f.stage === "refunding" || f.stage === "refunded")) return { stage: "refunded" };
  if (raise.status === "unsuccessful" || raise.status === "cancelled") return { stage: "refunded" };
  const funded = raise.status === "completed" || (f && f.stage !== "awaiting_target");
  if (!funded) return { stage: "collecting" };

  const paidAt = f?.events.find((e) => e.stage === "vendor_assignment")?.date ?? f?.events[0]?.date ?? raise.deadline;
  const proofDue = new Date(new Date(paidAt).getTime() + PROOF_DEADLINE_DAYS * DAY).toISOString();

  let proof = local;
  let seededAccepted = false;
  if (!proof && f && (f.stage === "delivered" || f.stage === "fulfilled")) {
    const last = f.events[f.events.length - 1];
    proof = {
      images: [raise.gallery[0] ?? raise.image].filter(Boolean),
      note: "Receipts and photos of everything bought with the funds.",
      date: last?.date ?? paidAt,
    };
    seededAccepted = f.stage === "fulfilled";
  }

  const base = { paidAt, proofDue, proof };
  if (decision === "flagged") return { ...base, stage: "flagged", flagReason };
  if (proof && (decision === "accepted" || (seededAccepted && !local))) return { ...base, stage: "proof_accepted" };
  if (proof) return { ...base, stage: "proof_posted" };
  return { ...base, stage: now > new Date(proofDue).getTime() ? "overdue" : "awaiting_proof" };
}

/** Combine the seeded timeline, this browser's proofs and admin decisions (`proof:<id>`, `proofwhy:<id>` = "iso|reason"). */
export function resolvePayout(
  raise: Raise,
  proofs: Record<string, RaiseProof>,
  overrides: Record<string, string>,
  now?: number,
): PayoutState {
  const local = proofs[raise.id];
  const decision = overrides[`proof:${raise.id}`];
  const why = overrides[`proofwhy:${raise.id}`];
  // New proof posted after a flag goes back to review.
  const flaggedAt = why?.split("|")[0];
  const effective = decision === "flagged" && local && flaggedAt && local.date > flaggedAt ? undefined : decision;
  return payoutState(raise, local, effective, why?.split("|").slice(1).join("|"), now);
}

export function usePayout(raise: Raise): PayoutState {
  const proofs = useProofs((s) => s.proofs);
  const overrides = useAdmin((s) => s.overrides);
  return resolvePayout(raise, proofs, overrides);
}
