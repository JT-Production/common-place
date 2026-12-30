import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";
import { BACKEND } from "@/config/backend";
import { getPublicSupabase } from "@/lib/backend/raises-server";
import { PUBLIC_STATUSES } from "@/lib/backend/raises";
import { categories } from "@/mocks/categories";

// Rebuilt at most hourly; a missing table (before a migration runs) just leaves that section out.
export const revalidate = 3600;

const STATIC: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] =
  [
    { path: "/", priority: 1, changeFrequency: "daily" },
    { path: "/discover", priority: 0.9, changeFrequency: "hourly" },
    { path: "/opportunities", priority: 0.9, changeFrequency: "hourly" },
    { path: "/feed", priority: 0.7, changeFrequency: "hourly" },
    { path: "/leaderboard", priority: 0.6, changeFrequency: "daily" },
    { path: "/how-it-works", priority: 0.6, changeFrequency: "monthly" },
    { path: "/about", priority: 0.5, changeFrequency: "monthly" },
    { path: "/pricing", priority: 0.5, changeFrequency: "monthly" },
    { path: "/trust-safety", priority: 0.5, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.4, changeFrequency: "monthly" },
    { path: "/help", priority: 0.4, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.3, changeFrequency: "yearly" },
    { path: "/guidelines", priority: 0.3, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  ];

async function rows<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !data ? [] : data;
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const out: MetadataRoute.Sitemap = [
    ...STATIC.map((s) => ({ url: `${base}${s.path}`, changeFrequency: s.changeFrequency, priority: s.priority })),
    ...categories.map((c) => ({
      url: `${base}/categories/${c.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
  ];
  if (!BACKEND) return out;

  const sb = getPublicSupabase();
  const [raises, opps, orgs, people] = await Promise.all([
    rows<{ slug: string; updated_at: string; status: string }>(
      sb.from("raises").select("slug, updated_at, status").in("status", PUBLIC_STATUSES).limit(10000),
    ),
    rows<{ slug: string; updated_at: string; status: string }>(
      sb.from("org_opportunities").select("slug, updated_at, status").in("status", ["open", "closed"]).limit(10000),
    ),
    rows<{ slug: string; updated_at: string }>(sb.from("organisations").select("slug, updated_at").limit(5000)),
    rows<{ username: string; updated_at: string }>(
      sb
        .from("profiles")
        .select("username, updated_at")
        .eq("account_type", "individual")
        .eq("status", "active")
        .eq("onboarded", true)
        .not("username", "is", null)
        .limit(20000),
    ),
  ]);

  for (const r of raises)
    out.push({
      url: `${base}/raises/${r.slug}`,
      lastModified: r.updated_at,
      changeFrequency: r.status === "active" ? "daily" : "monthly",
      priority: r.status === "active" ? 0.8 : 0.4,
    });
  for (const o of opps)
    out.push({
      url: `${base}/opportunities/${o.slug}`,
      lastModified: o.updated_at,
      changeFrequency: o.status === "open" ? "daily" : "monthly",
      priority: o.status === "open" ? 0.8 : 0.3,
    });
  for (const o of orgs)
    out.push({ url: `${base}/org/${o.slug}`, lastModified: o.updated_at, changeFrequency: "weekly", priority: 0.5 });
  for (const p of people)
    out.push({
      url: `${base}/u/${encodeURIComponent(p.username)}`,
      lastModified: p.updated_at,
      changeFrequency: "weekly",
      priority: 0.5,
    });
  return out;
}
