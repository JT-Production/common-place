"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { removeAllAvatars } from "./storage";
import { SESSION_LOST } from "./auth";

/**
 * Permanently deletes the signed-in user's account: their photos in Storage, then the auth user via the
 * `delete_my_account()` function (0002_phase0.sql). The profile row goes with it (on delete cascade).
 * Returns an error message, or null on success. The caller then signs out locally.
 */
export async function deleteMyAccount(sb: SupabaseClient): Promise<string | null> {
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return SESSION_LOST;
  await removeAllAvatars(sb, user.id).catch(() => undefined);
  const { error } = await sb.rpc("delete_my_account");
  if (error) {
    if (error.code === "PGRST202" || /could not find the function/i.test(error.message))
      return "Account deletion isn't set up yet. Run supabase/migrations/0002_phase0.sql in the Supabase SQL editor.";
    return error.message;
  }
  await sb.auth.signOut({ scope: "local" });
  return null;
}
