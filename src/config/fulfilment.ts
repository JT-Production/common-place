import type { FulfilmentStage } from "@/types";

/**
 * Fulfilment model (WDP §6). Commonplace — not the recipient — selects and pays vendors.
 * Recipients never receive the collected funds directly.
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
export const refundRules = [
  "A fixed-target Raise that doesn't reach its target by the deadline is refunded in full.",
  "A Raise cancelled before items are ordered is refunded.",
  "If fulfilment becomes impossible, Commonplace starts the refund process.",
  "Fraudulent or seriously misrepresented Raises are investigated under the enforcement policy.",
];

export const RECOMMENDED_DURATION_DAYS = 7;
