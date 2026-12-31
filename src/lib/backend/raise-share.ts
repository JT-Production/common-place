import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Shareable Raises (0008). A Raise's public link is `/raises/<slug>`; the slug is fixed once the Raise is live, so
 * shared links never break. Pre-filled channel links add `?s=<channel>` so visits can be attributed; "Copy link"
 * and the device share sheet use the clean canonical URL (the source then comes from the referrer, if any).
 */

export type VisitSource =
  | "whatsapp"
  | "x"
  | "facebook"
  | "instagram"
  | "telegram"
  | "linkedin"
  | "tiktok"
  | "email"
  | "search"
  | "commonplace"
  | "link"
  | "direct"
  | "other";

export const SOURCE_LABEL: Record<VisitSource, string> = {
  whatsapp: "WhatsApp",
  x: "X",
  facebook: "Facebook",
  instagram: "Instagram",
  telegram: "Telegram",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  email: "Email",
  search: "Search engines",
  commonplace: "Within Commonplace",
  link: "Shared link",
  direct: "Direct / unknown",
  other: "Other websites",
};

const SOURCES = new Set(Object.keys(SOURCE_LABEL));

/** Public origin for links people paste elsewhere. Production should set NEXT_PUBLIC_SITE_URL. */
export function publicOrigin() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  return typeof window !== "undefined" ? window.location.origin : "";
}

export const raisePath = (slug: string) => `/raises/${slug}`;
export const raiseUrl = (slug: string, source?: VisitSource, origin = publicOrigin()) =>
  `${origin}${raisePath(slug)}${source ? `?s=${source}` : ""}`;

export type ShareChannel = "whatsapp" | "x" | "facebook" | "linkedin" | "telegram" | "email";

export function shareText(title: string, creatorName: string) {
  return `Support “${title}” by ${creatorName} on Commonplace`;
}

export function channelUrl(
  channel: ShareChannel,
  slug: string,
  title: string,
  creatorName: string,
  origin = publicOrigin(),
) {
  const url = raiseUrl(slug, channel, origin);
  const text = shareText(title, creatorName);
  const e = encodeURIComponent;
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${e(`${text} ${url}`)}`;
    case "x":
      return `https://x.com/intent/post?text=${e(text)}&url=${e(url)}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`;
    case "telegram":
      return `https://t.me/share/url?url=${e(url)}&text=${e(text)}`;
    case "email":
      return `mailto:?subject=${e(title)}&body=${e(`${text}\n\n${url}`)}`;
  }
}

/** Map a referrer to a source. Same-site referrers count as "commonplace". */
export function classifyReferrer(referrer: string, ownHost: string): VisitSource {
  if (!referrer) return "direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "direct";
  }
  if (host === ownHost.replace(/^www\./, "")) return "commonplace";
  const is = (...hs: string[]) => hs.some((h) => host === h || host.endsWith(`.${h}`));
  if (is("t.co", "x.com", "twitter.com")) return "x";
  if (is("whatsapp.com", "wa.me")) return "whatsapp";
  if (is("facebook.com", "fb.com", "fb.me", "messenger.com")) return "facebook";
  if (is("instagram.com")) return "instagram";
  if (is("t.me", "telegram.org", "telegram.me")) return "telegram";
  if (is("linkedin.com", "lnkd.in")) return "linkedin";
  if (is("tiktok.com")) return "tiktok";
  if (is("mail.google.com", "outlook.live.com", "outlook.office.com", "mail.yahoo.com")) return "email";
  if (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|brave|yandex|baidu)\./.test(host)) return "search";
  return "other";
}

/**
 * Where this Raise page view came from. A `?s=` tag wins; otherwise the referrer — but only for the page the visitor
 * landed on. In-app navigation keeps the original document.referrer, so those views count as "commonplace".
 */
export function detectVisitSource(): VisitSource {
  const params = new URLSearchParams(window.location.search);
  const tagged = params.get("s")?.toLowerCase();
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  let landedHere = true;
  if (nav?.name) {
    try {
      landedHere = new URL(nav.name).pathname === window.location.pathname;
    } catch {
      /* keep true */
    }
  }
  if (!landedHere) return "commonplace";
  if (tagged && SOURCES.has(tagged)) return tagged as VisitSource;
  return classifyReferrer(document.referrer, window.location.hostname);
}

const ANON_KEY = "cp-anon-id";
export function anonVisitorId() {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Fire-and-forget. The server ignores the creator's own visits and dedupes per visitor per day. */
export async function recordRaiseVisit(sb: SupabaseClient, raiseId: string, source: VisitSource) {
  const vid = anonVisitorId();
  if (!vid) return;
  try {
    await sb.rpc("record_raise_visit", { rid: raiseId, src: source, vid });
  } catch {
    /* analytics must never break the page */
  }
}

export type RaiseVisitStats = {
  total: number;
  last7: number;
  today: number;
  by_source: { source: VisitSource; visits: number }[];
  daily: { day: string; visits: number }[];
};

export async function fetchRaiseVisitStats(sb: SupabaseClient, raiseId: string): Promise<RaiseVisitStats> {
  const { data, error } = await sb.rpc("raise_visit_stats", { rid: raiseId });
  if (error) throw new Error(error.message);
  return data as RaiseVisitStats;
}
