import { isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Demo mode: seeded personas ("Demo institution" / "Demo admin"), persona switching and local-only
 * institution sign-up. ON in the preview (`NEXT_PUBLIC_DEMO_MODE=true`), OFF in production (leave it unset).
 * Without Supabase configured the whole app is a local demo, so demo mode is forced on.
 * When OFF, /admin is protected on the server by the real `profiles.role = 'admin'`.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true" || !isSupabaseConfigured();
