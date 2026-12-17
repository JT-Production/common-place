/**
 * FEE POLICY — UNRESOLVED (PRD §9, §13).
 * The PRD explicitly says the transaction-fee approach is undecided.
 * These values are ILLUSTRATIVE PLACEHOLDERS so the UI can show a transparent
 * breakdown. Change them here; every fee shown in the app reads from this file.
 */
export const feeConfig = {
  /** Platform fee charged on contributions. 0 = core access free (PRD default direction). */
  platformFeeRate: 0,
  /** Illustrative card-processing estimate passed through from a payment provider. */
  processingRate: 0.029,
  processingFixed: 0.3,
  /** Whether contributors can optionally cover processing so creators receive the full amount. */
  allowContributorCoversFees: true,
  /** Optional voluntary tip to Commonplace (common model). Disabled by default. */
  allowPlatformTip: false,
} as const;

export function calculateFees(amount: number, coverFees: boolean) {
  const platform = round(amount * feeConfig.platformFeeRate);
  const processing = amount > 0 ? round(amount * feeConfig.processingRate + feeConfig.processingFixed) : 0;
  const total = coverFees ? round(amount + processing + platform) : amount;
  const creatorReceives = coverFees ? amount : round(amount - processing - platform);
  return { platform, processing, total, creatorReceives };
}

/** Round to 2dp. Production code must use integer minor units — see docs/backend-integration.md. */
function round(n: number) {
  return Math.round(n * 100) / 100;
}
