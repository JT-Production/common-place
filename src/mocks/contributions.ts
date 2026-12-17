import type { Contribution } from "@/types";
import { raises } from "./raises";
import { avatar } from "./media";
import { seeded } from "@/lib/seeded";

/** Contributions made by the demo member (u1). */
export const myContributions: Contribution[] = [
  {
    id: "ct-1001",
    raiseId: "r1",
    contributorName: "Tobi Adeyemi",
    userId: "u1",
    amount: 50,
    fee: 1.75,
    currency: "USD",
    date: "2026-11-24T10:12:00Z",
    status: "succeeded",
    anonymous: false,
    message: "Can't wait to hear this live in Lagos.",
    method: "card",
  },
  {
    id: "ct-1002",
    raiseId: "r2",
    contributorName: "Tobi Adeyemi",
    userId: "u1",
    amount: 25,
    fee: 1.03,
    currency: "USD",
    date: "2026-11-20T18:40:00Z",
    status: "succeeded",
    anonymous: false,
    method: "card",
  },
  {
    id: "ct-1003",
    raiseId: "r3",
    contributorName: "Tobi Adeyemi",
    userId: "u1",
    amount: 100,
    fee: 3.2,
    currency: "USD",
    date: "2026-11-12T08:05:00Z",
    status: "succeeded",
    anonymous: true,
    method: "bank_transfer",
  },
  {
    id: "ct-1004",
    raiseId: "r4",
    contributorName: "Tobi Adeyemi",
    userId: "u1",
    amount: 15,
    fee: 0.74,
    currency: "USD",
    date: "2026-11-02T21:30:00Z",
    status: "pending",
    anonymous: false,
    method: "wallet",
  },
  {
    id: "ct-1005",
    raiseId: "r7",
    contributorName: "Tobi Adeyemi",
    userId: "u1",
    amount: 40,
    fee: 1.46,
    currency: "USD",
    date: "2026-09-18T12:00:00Z",
    status: "succeeded",
    anonymous: false,
    method: "card",
  },
  {
    id: "ct-1006",
    raiseId: "r6",
    contributorName: "Tobi Adeyemi",
    userId: "u1",
    amount: 30,
    fee: 1.17,
    currency: "EUR",
    date: "2026-11-27T15:20:00Z",
    status: "failed",
    anonymous: false,
    method: "card",
  },
];

const NAMES = [
  "Ada N.",
  "James K.",
  "Fatima B.",
  "Lucas M.",
  "Yuki T.",
  "Emeka O.",
  "Grace W.",
  "Omar H.",
  "Sara L.",
  "Kofi A.",
  "Elena R.",
  "Musa D.",
  "Chloé P.",
  "Ravi S.",
  "Zainab Y.",
  "Noah F.",
];
const MESSAGES = [
  "Keep going!",
  "So proud of this.",
  "Can't wait to see it.",
  undefined,
  "From one creator to another.",
  undefined,
  "This matters.",
  undefined,
];

/** Recent contributions shown on a Raise page — deterministic per Raise. */
export function recentContributionsFor(raiseId: string, count = 8): Contribution[] {
  const r = raises.find((x) => x.id === raiseId);
  if (!r || r.contributors === 0) return [];
  const rand = seeded(raiseId);
  const avg = r.raised / r.contributors;
  return Array.from({ length: Math.min(count, r.contributors) }, (_, i) => {
    const anonymous = rand() < 0.2;
    const amount = Math.max(5, Math.round((avg * (0.3 + rand() * 1.6)) / 5) * 5);
    const d = new Date("2026-11-30T12:00:00Z");
    d.setHours(d.getHours() - Math.round(i * (3 + rand() * 20)));
    const name = NAMES[Math.floor(rand() * NAMES.length)];
    return {
      id: `${raiseId}-ct-${i}`,
      raiseId,
      contributorName: anonymous ? "Anonymous" : name,
      contributorAvatar: anonymous ? undefined : avatar(Math.floor(rand() * 70) + 1),
      amount,
      fee: 0,
      currency: r.currency,
      date: d.toISOString(),
      status: "succeeded" as const,
      anonymous,
      hideAmount: rand() < 0.15,
      message: MESSAGES[Math.floor(rand() * MESSAGES.length)],
      method: "card" as const,
    };
  });
}

/** Platform-wide transactions for the admin ledger. */
export function platformTransactions(): (Contribution & { raiseTitle: string })[] {
  return raises
    .filter((r) => r.contributors > 0)
    .flatMap((r) => recentContributionsFor(r.id, 5).map((c) => ({ ...c, raiseTitle: r.title })))
    .concat(myContributions.map((c) => ({ ...c, raiseTitle: raises.find((r) => r.id === c.raiseId)!.title })))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
}
