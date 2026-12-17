import { raises } from "./raises";
import { seeded } from "@/lib/seeded";
import { TODAY } from "@/lib/formatters";

export type DailyPoint = { date: string; amount: number; contributors: number; cumulative: number };

/**
 * Daily contribution series for a Raise, derived from its real totals so the
 * chart always sums exactly to `raise.raised` and `raise.contributors`.
 */
export function raiseSeries(raiseId: string): DailyPoint[] {
  const r = raises.find((x) => x.id === raiseId);
  if (!r || r.raised === 0) return [];
  const start = new Date(r.createdAt);
  const endCap = r.deadline && new Date(r.deadline) < TODAY ? new Date(r.deadline) : TODAY;
  const days = Math.max(1, Math.round((+endCap - +start) / 86400000));
  const rand = seeded(`series-${raiseId}`);
  // launch spike + decay + noise
  const weights = Array.from({ length: days }, (_, i) => (i < 3 ? 3 - i * 0.6 : 1) * (0.5 + rand()));
  const total = weights.reduce((a, b) => a + b, 0);
  let cum = 0,
    cumC = 0;
  return weights.map((w, i) => {
    const last = i === days - 1;
    const amount = last ? r.raised - cum : Math.round((w / total) * r.raised);
    const contributors = last ? r.contributors - cumC : Math.round((w / total) * r.contributors);
    cum += amount;
    cumC += contributors;
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return { date: d.toISOString().slice(0, 10), amount, contributors, cumulative: cum };
  });
}

/** Last N days of combined activity across a set of Raises (creator dashboard). */
export function combinedSeries(raiseIds: string[], lastDays = 30) {
  const map = new Map<string, number>();
  raiseIds.forEach((id) => raiseSeries(id).forEach((p) => map.set(p.date, (map.get(p.date) ?? 0) + p.amount)));
  return Array.from({ length: lastDays }, (_, i) => {
    const d = new Date(TODAY);
    d.setDate(d.getDate() - (lastDays - 1 - i));
    const key = d.toISOString().slice(0, 10);
    return { date: key, amount: map.get(key) ?? 0 };
  });
}
