import { DEMO_MODE } from "@/config/demo";
import { isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Where content comes from (Phases 1–3).
 * - BACKEND (production: Supabase configured, demo mode off): the Opportunities Feed, the social layer
 *   (profiles, follows, posts, comments, likes, bookmarks, notifications) and Raises (drafts, review, updates,
 *   extensions, saves) read and write Supabase.
 * - Demo mode (previews): the seeded mock world, with interactions stored in this browser.
 * Auth is real in both. Payments, payouts and organisations stay simulated until Phases 4–6.
 */
export const BACKEND = isSupabaseConfigured() && !DEMO_MODE;

/** Supabase ids are UUIDs; seeded demo ids look like "c3" or "op4". */
export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
