/**
 * Opportunities Feed model (Feature Brief). Commonplace opportunities and approved external listings
 * are normalised into one `FeedItem` shape so they can be filtered, personalised and rendered together.
 */
import { differenceInCalendarDays } from "date-fns";
import {
  categoryLabel,
  regionFromPlace,
  regionParents,
  STALE_AFTER_DAYS,
  typeCategory,
} from "@/config/opportunity-feed";
import { getInstitution } from "@/mocks/institutions";
import { getSource } from "@/mocks/external-opportunities";
import { getCategory } from "@/mocks/categories";
import { now } from "@/lib/formatters";
import { opportunityValue } from "./format";
import type {
  Creator,
  ExternalListing,
  ListingAvailability,
  Opportunity,
  OpportunityCategory,
  OpportunityType,
  Region,
  User,
} from "@/types";

export type FeedStatus = "open" | "closed" | "expired" | "unavailable";
export type Compensation = "paid" | "unpaid" | "unstated";

export type FeedItem = {
  id: string;
  slug: string;
  href: string;
  origin: "commonplace" | "external";
  title: string;
  summary: string;
  organisation: { name: string; logo?: string; verified?: boolean; href?: string };
  type: OpportunityType;
  category: OpportunityCategory;
  location: string;
  remote: boolean;
  regions: Region[];
  value: string;
  compensation: Compensation;
  closesAt?: string;
  postedAt: string;
  status: FeedStatus;
  source: { name: string; domain?: string; url?: string };
  lastCheckedAt?: string;
  /** External listing not re-checked within STALE_AFTER_DAYS. */
  stale: boolean;
  categorySlugs: string[];
  skills: string[];
  applicants?: number;
};

/** Regions for seeded Commonplace opportunities (their locations are free text). */
const commonplaceRegions: Record<string, Region[]> = {
  op1: ["africa", "uk_europe"],
  op2: ["nigeria", "west_africa", "africa", "uk_europe"],
  op3: ["global"],
  op4: ["west_africa"],
  op5: ["west_africa"],
  op6: ["africa"],
  op7: ["global"],
  op8: ["uk_europe"],
  op9: ["nigeria"],
  op10: ["global"],
  op11: ["west_africa"],
  op12: ["africa", "uk_europe"],
  op13: ["nigeria"],
};

function compensationOf(amount: unknown, text?: string): Compensation {
  if (amount) return "paid";
  if (!text) return "unstated";
  return /\b(unpaid|free|volunteer)\b/i.test(text) ? "unpaid" : "paid";
}

export function fromOpportunity(o: Opportunity): FeedItem {
  const org = o.org ?? getInstitution(o.orgId);
  const region = regionFromPlace(o.location);
  return {
    id: o.id,
    slug: o.slug,
    href: `/opportunities/${o.slug}`,
    origin: "commonplace",
    title: o.title,
    summary: o.summary,
    organisation: {
      name: org?.name ?? "Organisation",
      logo: org?.logo,
      verified: org?.verification === "verified",
      href: org ? `/org/${org.slug}` : undefined,
    },
    type: o.type,
    category: typeCategory[o.type],
    location: o.location,
    remote: o.remote,
    regions: commonplaceRegions[o.id] ?? (o.remote ? ["global"] : region ? [region] : ["global"]),
    value: opportunityValue(o),
    compensation: compensationOf(o.amount, o.compensation),
    closesAt: o.closesAt,
    postedAt: o.opensAt,
    status: o.status === "open" ? "open" : "closed",
    source: { name: "Commonplace" },
    stale: false,
    categorySlugs: o.categorySlugs,
    skills: o.skills ?? [],
    applicants: o.applicants,
  };
}

export function fromExternal(
  l: ExternalListing,
  check?: { availability: ListingAvailability; checkedAt: string },
): FeedItem {
  const src = l.source ?? getSource(l.sourceId);
  const availability = check?.availability ?? l.availability;
  const lastCheckedAt = check?.checkedAt ?? l.lastCheckedAt;
  const passed = l.closesAt ? differenceInCalendarDays(new Date(l.closesAt), now()) < 0 : false;
  const status: FeedStatus =
    availability === "unavailable" ? "unavailable" : availability === "expired" || passed ? "expired" : "open";
  return {
    id: l.id,
    slug: l.slug,
    href: `/opportunities/${l.slug}`,
    origin: "external",
    title: l.title,
    summary: l.summary,
    organisation: { name: l.organisation },
    type: l.type,
    category: typeCategory[l.type],
    location: l.location,
    remote: l.remote,
    regions: l.regions,
    value: opportunityValue(l, "Not stated"),
    compensation: compensationOf(l.amount, l.compensation),
    closesAt: l.closesAt,
    postedAt: l.postedAt,
    status,
    source: { name: src?.name ?? "External source", domain: src?.domain, url: l.url },
    lastCheckedAt,
    stale: differenceInCalendarDays(now(), new Date(lastCheckedAt)) > STALE_AFTER_DAYS,
    categorySlugs: l.categorySlugs,
    skills: l.skills ?? [],
  };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export const dedupeKey = (i: Pick<FeedItem, "title" | "organisation">) =>
  `${norm(i.organisation.name)}|${norm(i.title)}`;

/**
 * Remove duplicates: a Commonplace listing always wins over an external copy; among external copies the
 * most recently checked wins. Returns the kept items and the ids that were dropped.
 */
export function dedupe(items: FeedItem[]) {
  const best = new Map<string, FeedItem>();
  for (const i of items) {
    const k = dedupeKey(i);
    const cur = best.get(k);
    if (!cur) best.set(k, i);
    else if (cur.origin === "external" && i.origin === "commonplace") best.set(k, i);
    else if (
      cur.origin === "external" &&
      i.origin === "external" &&
      +new Date(i.lastCheckedAt ?? 0) > +new Date(cur.lastCheckedAt ?? 0)
    )
      best.set(k, i);
  }
  const kept = new Set([...best.values()].map((i) => i.id));
  return { items: items.filter((i) => kept.has(i.id)), removed: items.filter((i) => !kept.has(i.id)).map((i) => i.id) };
}

/** True if someone in `region` may apply (a listing for "africa" accepts someone in "nigeria"). */
export function eligibleIn(item: Pick<FeedItem, "regions" | "remote">, region: Region) {
  if (item.regions.includes("global")) return true;
  return [region, ...regionParents[region]].some((r) => item.regions.includes(r));
}

export const isOpen = (i: FeedItem) => i.status === "open";

/** Days until the deadline (null = rolling / not stated). */
export const daysToDeadline = (i: FeedItem) =>
  i.closesAt ? differenceInCalendarDays(new Date(i.closesAt), now()) : null;

/* ───────────── Personalisation ───────────── */

export type Signals = { interests: string[]; skills: string[]; region?: Region; place?: string };

export function signalsFor(user: User | null, profile?: Creator): Signals | null {
  if (!user || user.accountType === "institution" || user.role === "admin") return null;
  const interests = [...new Set([...(user.interests ?? []), ...(profile?.categories ?? [])])];
  const skills = profile?.skills ?? user.profile?.skills ?? [];
  const place = user.location ?? profile?.location ?? user.country;
  return { interests, skills, region: regionFromPlace(place) ?? regionFromPlace(user.country), place };
}

export const hasSignals = (s: Signals | null) => !!s && (s.interests.length > 0 || s.skills.length > 0);

/** Score an item for a user and explain why (shown on the card). Pure and cheap: runs client-side. */
export function personalise(item: FeedItem, s: Signals) {
  let score = 0;
  const reasons: string[] = [];
  const interestHits = item.categorySlugs.filter((c) => s.interests.includes(c));
  if (interestHits.length) {
    score += 3 * Math.min(2, interestHits.length);
    reasons.push(`Matches your interest in ${getCategory(interestHits[0]!)?.name ?? interestHits[0]}`);
  }
  const mySkills = s.skills.map((x) => x.toLowerCase());
  const skillHits = item.skills.filter((k) =>
    mySkills.some((m) => m === k.toLowerCase() || k.toLowerCase().includes(m)),
  );
  if (skillHits.length) {
    score += 2 * Math.min(2, skillHits.length);
    reasons.push(`Uses your skill: ${skillHits[0]}`);
  }
  if (s.region && eligibleIn(item, s.region)) {
    score += item.regions.includes("global") ? 1 : 2;
    if (!item.regions.includes("global") && reasons.length < 2)
      reasons.push(`Open to people in ${s.place ?? "your area"}`);
  } else if (s.region && !item.remote) score -= 3;
  if (item.remote) score += 0.5;
  const d = daysToDeadline(item);
  if (d !== null && d >= 0 && d <= 14) score += 0.5;
  if (differenceInCalendarDays(now(), new Date(item.postedAt)) <= 7) score += 0.5;
  if (!isOpen(item)) score -= 10;
  return { score, reasons: reasons.slice(0, 2) };
}

/* ───────────── Filters ───────────── */

export type FeedFilters = {
  q: string;
  category: OpportunityCategory | null;
  type: OpportunityType | null;
  origin: "commonplace" | "external" | null;
  region: Region | null;
  remote: boolean;
  pay: Compensation | null;
  deadline: "7" | "30" | "rolling" | null;
  show: "open" | "all";
};

export function applyFilters(items: FeedItem[], f: FeedFilters) {
  const q = f.q.trim().toLowerCase();
  return items.filter((i) => {
    if (f.show === "open" && !isOpen(i)) return false;
    if (f.category && i.category !== f.category) return false;
    if (f.type && i.type !== f.type) return false;
    if (f.origin && i.origin !== f.origin) return false;
    if (f.remote && !i.remote) return false;
    if (f.region && !eligibleIn(i, f.region)) return false;
    if (f.pay && i.compensation !== f.pay) return false;
    if (f.deadline) {
      const d = daysToDeadline(i);
      if (f.deadline === "rolling" ? d !== null : d === null || d < 0 || d > Number(f.deadline)) return false;
    }
    if (
      q &&
      ![
        i.title,
        i.summary,
        i.location,
        i.organisation.name,
        i.source.name,
        categoryLabel(i.category),
        ...i.skills,
      ].some((x) => x.toLowerCase().includes(q))
    )
      return false;
    return true;
  });
}

const statusRank: Record<FeedStatus, number> = { open: 0, closed: 1, expired: 2, unavailable: 3 };
export function sortItems(items: FeedItem[], sort: "latest" | "closing") {
  return [...items].sort((a, b) => {
    const s = statusRank[a.status] - statusRank[b.status];
    if (s) return s;
    if (sort === "closing") {
      const da = daysToDeadline(a) ?? 9999;
      const db = daysToDeadline(b) ?? 9999;
      return da - db;
    }
    return +new Date(b.postedAt) - +new Date(a.postedAt);
  });
}
