/**
 * Feed worker (Phase 1): reads each active feed source's RSS/Atom URL and adds new items. Items from
 * `trusted` sources are published straight away (auto-approved); `probation` sources' items wait in the
 * review queue as `pending`. Then it expires listings whose deadline has passed.
 *
 * Callers:
 *  - Vercel Cron (vercel.json), authorised by `Authorization: Bearer $CRON_SECRET` (Vercel sends this itself).
 *  - The admin "Sync now" button, authorised by the admin's Supabase access token.
 * Writes use the service-role key (server-only env; never NEXT_PUBLIC_). Inserts are still audit-logged.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseFeed } from "@/lib/backend/rss";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_ITEMS_PER_SOURCE = 50;
const MAX_BYTES = 2_000_000;
const FETCH_TIMEOUT_MS = 15_000;

type FeedSource = {
  id: string;
  status: "trusted" | "probation";
  name: string;
  feed_url: string;
  default_type: string;
  default_regions: string[];
  categories: string[];
};

function admin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function authorised(req: NextRequest, sb: SupabaseClient) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return false;
  const secret = process.env.CRON_SECRET;
  if (secret && token === secret) return true;
  // Otherwise it must be a signed-in admin's access token.
  const { data } = await sb.auth.getUser(token);
  if (!data.user) return false;
  const { data: p } = await sb.from("profiles").select("role, status").eq("id", data.user.id).maybeSingle();
  return p?.role === "admin" && p.status !== "suspended";
}

async function readFeed(url: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "user-agent": "CommonplaceFeedBot/1.0 (+https://github.com/JT-Production/common-place)",
        accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1",
      },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > MAX_BYTES) throw new Error("Feed is too large");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

async function syncSource(sb: SupabaseClient, src: FeedSource) {
  const xml = await readFeed(src.feed_url);
  const items = parseFeed(xml).slice(0, MAX_ITEMS_PER_SOURCE);
  const trusted = src.status === "trusted";
  const now = new Date().toISOString();
  const rows = items
    .filter((i) => i.title.length >= 3)
    .map((i) => {
      const paragraphs = i.summary
        .split("\n")
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 12)
        .map((p) => clip(p, 1200));
      return {
        source_id: src.id,
        external_id: i.guid,
        url: i.link,
        title: clip(i.title, 200),
        organisation: clip(src.name, 120),
        summary: clip(i.summary.replace(/\s+/g, " ") || i.title, 400),
        description: paragraphs,
        type: src.default_type,
        location: "",
        remote: true,
        regions: src.default_regions?.length ? src.default_regions : ["global"],
        category_slugs: [],
        posted_at: i.published ?? new Date().toISOString(),
        // Trusted sources skip the queue; admins can still remove any listing afterwards.
        review: trusted ? "approved" : "pending",
        review_reason: trusted ? "Auto-approved: trusted source" : null,
        reviewed_at: trusted ? now : null,
        created_by: null,
      };
    });
  let added = 0;
  if (rows.length) {
    // Existing items (same source + external id) are left untouched: decisions and edits are never overwritten.
    const { data, error } = await sb
      .from("external_listings")
      .upsert(rows, { onConflict: "source_id,external_id", ignoreDuplicates: true })
      .select("id");
    if (error) throw new Error(error.message);
    added = data?.length ?? 0;
  }
  await sb.from("opportunity_sources").update({ last_sync_at: now }).eq("id", src.id);
  return { found: items.length, added, published: trusted ? added : 0 };
}

async function run(req: NextRequest) {
  const sb = admin();
  if (!sb)
    return NextResponse.json(
      { error: "Feed worker isn't configured: set SUPABASE_SERVICE_ROLE_KEY (and CRON_SECRET) on the server." },
      { status: 503 },
    );
  if (!(await authorised(req, sb))) return NextResponse.json({ error: "Not authorised" }, { status: 401 });

  const only = req.nextUrl.searchParams.get("source");
  let q = sb
    .from("opportunity_sources")
    .select("id, name, status, feed_url, default_type, default_regions, categories")
    .eq("method", "feed")
    .neq("status", "paused")
    .not("feed_url", "is", null);
  if (only) q = q.eq("id", only);
  const { data: sources, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results = await Promise.all(
    (sources as FeedSource[]).map(async (s) => {
      try {
        return { source: s.id, name: s.name, ...(await syncSource(sb, s)) };
      } catch (e) {
        return { source: s.id, name: s.name, error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
  const { data: expired } = await sb.rpc("expire_listings");
  return NextResponse.json({
    sources: results,
    added: results.reduce((n, r) => n + ("added" in r ? (r.added ?? 0) : 0), 0),
    published: results.reduce((n, r) => n + ("published" in r ? (r.published ?? 0) : 0), 0),
    expired: typeof expired === "number" ? expired : 0,
  });
}

export const GET = run;
export const POST = run;
