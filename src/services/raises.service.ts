/**
 * Raise data access. Every function is async and returns plain typed data so
 * the mock implementation can be swapped for Supabase without touching UI.
 * See docs/backend-integration.md → "Replacing mock services".
 */
import { raises, publicRaises } from "@/mocks/raises";
import { getCreator } from "@/mocks/creators";
import { TODAY } from "@/lib/formatters";
import type { Paginated, RaiseQuery, RaiseWithCreator } from "./types";
import type { Raise } from "@/types";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import * as live from "@/lib/backend/raises";

/**
 * Real-DB mode (BACKEND): async reads go to Supabase (browser client; server pages use
 * `@/lib/backend/raises-server`). The synchronous helpers below only serve the demo world, so in real-DB
 * mode they return nothing rather than sample Raises that link to pages which don't exist.
 */
const sb = () => (BACKEND ? getSupabase() : null);
const demo = <T>(v: T, empty: T): T => (BACKEND ? empty : v);

const withCreator = (r: Raise): RaiseWithCreator => ({ ...r, creator: getCreator(r.creatorId)! });
const momentum = (r: Raise) => r.contributors / Math.max(1, (+TODAY - +new Date(r.createdAt)) / 86400000);

export function queryRaises(query: RaiseQuery = {}): Paginated<RaiseWithCreator> {
  const { q, category, sort = "trending", status = "active", page = 1, pageSize = 9 } = query;
  let list = status === "all" ? publicRaises : publicRaises.filter((r) => r.status === status);
  if (category) list = list.filter((r) => r.categorySlug === category);
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter((r) => {
      const c = getCreator(r.creatorId);
      return [r.title, r.excerpt, r.location, c?.name, ...r.tags].some((f) => f?.toLowerCase().includes(needle));
    });
  }
  const sorted = [...list].sort((a, b) => {
    switch (sort) {
      case "newest":
        return +new Date(b.createdAt) - +new Date(a.createdAt);
      case "most-funded":
        return b.raised - a.raised;
      case "ending-soon":
        return (a.deadline ? +new Date(a.deadline) : Infinity) - (b.deadline ? +new Date(b.deadline) : Infinity);
      case "close-to-goal":
        return b.raised / b.goal - a.raised / a.goal;
      default:
        return momentum(b) - momentum(a);
    }
  });
  const total = sorted.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const items = sorted.slice((page - 1) * pageSize, page * pageSize).map(withCreator);
  return { items, total, page, pageSize, pageCount };
}

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

export const raisesService = {
  /** Attach creator to a raw Raise (sync, for client-side composition). */
  withCreator,
  getByIdSync(id: string) {
    if (BACKEND) return null;
    const r = raises.find((x) => x.id === id);
    return r ? withCreator(r) : null;
  },
  async list(query: RaiseQuery): Promise<Paginated<RaiseWithCreator>> {
    const c = sb();
    if (c) return live.fetchRaises(c, query);
    if (BACKEND) return { items: [], total: 0, page: 1, pageSize: query.pageSize ?? 9, pageCount: 1 };
    await delay();
    return queryRaises(query);
  },
  async getBySlug(slug: string): Promise<RaiseWithCreator | null> {
    const c = sb();
    if (c) return live.fetchRaiseBySlug(c, slug);
    if (BACKEND) return null;
    const r = raises.find((x) => x.slug === slug);
    return r ? withCreator(r) : null;
  },
  async getById(id: string): Promise<RaiseWithCreator | null> {
    const c = sb();
    if (c) return live.fetchRaiseById(c, id);
    if (BACKEND) return null;
    const r = raises.find((x) => x.id === id);
    return r ? withCreator(r) : null;
  },
  featured() {
    return demo(publicRaises, [])
      .filter((r) => r.featured)
      .map(withCreator);
  },
  byCreator(creatorId: string, includePrivate = false) {
    return demo(raises, [])
      .filter((r) => r.creatorId === creatorId && (includePrivate || r.status === "active" || r.status === "completed"))
      .map(withCreator);
  },
  related(raise: Raise, n = 3) {
    return demo(publicRaises, [])
      .filter((r) => r.id !== raise.id && r.status === "active")
      .sort((a, b) => Number(b.categorySlug === raise.categorySlug) - Number(a.categorySlug === raise.categorySlug))
      .slice(0, n)
      .map(withCreator);
  },
  suggestions(q: string) {
    if (!q || BACKEND) return [];
    const n = q.toLowerCase();
    return publicRaises
      .filter((r) => r.title.toLowerCase().includes(n) || r.tags.some((t) => t.includes(n)))
      .slice(0, 5)
      .map(withCreator);
  },
};
