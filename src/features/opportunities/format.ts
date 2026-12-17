import { formatMoney } from "@/lib/formatters";
import type { Opportunity } from "@/types";

/** Human summary of what an opportunity offers. */
export function opportunityValue(o: Pick<Opportunity, "amount" | "compensation">, fallback = "Unpaid") {
  if (o.amount) {
    const { min, max, currency, per } = o.amount;
    const range = min
      ? `${formatMoney(min, currency)}–${formatMoney(max, currency)}`
      : `Up to ${formatMoney(max, currency)}`;
    return per ? `${range} / ${per}` : range;
  }
  return o.compensation ?? fallback;
}
