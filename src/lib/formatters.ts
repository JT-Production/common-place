import { differenceInCalendarDays, format } from "date-fns";
import type { CurrencyCode } from "@/types";
import { BACKEND } from "@/config/backend";

/** Fixed "today" for the demo world, so seeded mock data (deadlines, "2h ago") stays stable. Mocks only. */
export const TODAY = new Date("2026-11-30T12:00:00Z");

/** The current time: the real clock with real data, the fixed demo date in demo mode. Call it, don't cache it. */
export const now = () => (BACKEND ? new Date() : TODAY);

/** Today's date as YYYY-MM-DD (UTC), e.g. for comparing with `deadline` columns. */
export const todayIso = () => now().toISOString().slice(0, 10);

export function formatMoney(
  amount: number,
  currency: CurrencyCode = "USD",
  opts: { cents?: boolean; compact?: boolean } = {},
) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: opts.compact ? "compact" : "standard",
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : opts.compact ? 1 : 0,
  }).format(amount);
}

export const formatNumber = (n: number, compact = false) =>
  new Intl.NumberFormat("en-US", { notation: compact ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);

export const percent = (raised: number, goal: number) => (goal > 0 ? Math.round((raised / goal) * 100) : 0);

export const formatDate = (d: string | Date, f = "d MMM yyyy") => format(new Date(d), f);

export function daysLeft(deadline: string | null) {
  if (!deadline) return null;
  return Math.max(0, differenceInCalendarDays(new Date(deadline), now()));
}

export function relative(d: string | Date) {
  const mins = Math.round((+now() - +new Date(d)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(d, "d MMM");
}
