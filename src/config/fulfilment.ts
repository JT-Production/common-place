import type { FulfilmentStage } from "@/types";

/**
 * MVP switch. `false` (MVP): Commonplace does NOT buy items for creators. Funds from a funded Raise are paid
 * out to the creator (minus fees), who must post proof — a receipt and/or photo — within PROOF_DEADLINE_DAYS.
 * Admins review the proof and can flag Raises that don't post it.
 *
 * `true`: the original vendor model (WDP §6) — Commonplace assigns a partner vendor, pays them directly and
 * tracks delivery. That code is kept (FulfilmentTracker, admin Fulfilment/Vendors, Delivery details) and
 * comes back by flipping this flag.
 */
export const COMMONPLACE_FULFILMENT = false;

/** Days after payout that a creator has to post proof of purchase. */
export const PROOF_DEADLINE_DAYS = 14;

export type PayoutStage =
  "collecting" | "awaiting_proof" | "proof_posted" | "proof_accepted" | "overdue" | "flagged" | "refunded";

export const payoutLabels: Record<PayoutStage, string> = {
  collecting: "Collecting",
  awaiting_proof: "Paid out · awaiting proof",
  proof_posted: "Proof posted",
  proof_accepted: "Proof checked",
  overdue: "Proof overdue",
  flagged: "Flagged",
  refunded: "Refunded",
};

/** The happy path shown in the public and creator trackers (MVP). */
export const payoutSteps: { key: "funded" | "paid_out" | "proof" | "checked"; label: string; description: string }[] = [
  { key: "funded", label: "Funded", description: "The Raise reached its target or closed." },
  { key: "paid_out", label: "Paid out", description: "Funds, minus fees, sent to the creator's payout account." },
  {
    key: "proof",
    label: "Proof posted",
    description: `The creator shares a receipt or photo within ${PROOF_DEADLINE_DAYS} days.`,
  },
  { key: "checked", label: "Proof checked", description: "Commonplace reviews the proof against the approved need." },
];

/**
 * Fulfilment model (WDP §6) — used only when COMMONPLACE_FULFILMENT is true.
 * Commonplace — not the recipient — selects and pays vendors.
 */
export const fulfilmentLabels: Record<FulfilmentStage, string> = {
  awaiting_target: "Collecting",
  vendor_assignment: "Assigning vendor",
  procurement: "Ordered & paid",
  in_delivery: "In delivery",
  delivered: "Delivered",
  fulfilled: "Fulfilled",
  refunding: "Refunding",
  refunded: "Refunded",
};

/** The happy-path order shown in progress trackers. */
export const fulfilmentSteps: { stage: FulfilmentStage; label: string; description: string }[] = [
  {
    stage: "vendor_assignment",
    label: "Vendor assigned",
    description: "Commonplace selects a verified partner vendor.",
  },
  { stage: "procurement", label: "Ordered & paid", description: "Commonplace pays the vendor directly." },
  { stage: "in_delivery", label: "In delivery", description: "The vendor delivers to the recipient." },
  { stage: "delivered", label: "Delivered", description: "Items or services handed over." },
  { stage: "fulfilled", label: "Confirmed", description: "The recipient confirms receipt." },
];

/**
 * Refund rules (WDP §4.2). Processing times are still an open decision (docs/decisions.md),
 * so the UI states the conditions but never promises a timeframe.
 */
const vendorRefundRules = [
  "A fixed-target Raise that doesn't reach its target by the deadline is refunded in full.",
  "A Raise cancelled before items are ordered is refunded.",
  "If fulfilment becomes impossible, Commonplace starts the refund process.",
  "Fraudulent or seriously misrepresented Raises are investigated under the enforcement policy.",
];
const payoutRefundRules = [
  "A fixed-target Raise that doesn't reach its target by the deadline is refunded in full.",
  "A Raise cancelled before payout is refunded.",
  `Creators must post proof of purchase within ${PROOF_DEADLINE_DAYS} days of payout. Missing or mismatched proof is investigated and can lead to restrictions.`,
  "Fraudulent or seriously misrepresented Raises are investigated under the enforcement policy.",
];
export const refundRules = COMMONPLACE_FULFILMENT ? vendorRefundRules : payoutRefundRules;

export const RECOMMENDED_DURATION_DAYS = 7;
