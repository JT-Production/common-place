"use client";
import { useEffect, useState } from "react";

export type Providers = { google: boolean; apple: boolean };
const NONE: Providers = { google: false, apple: false };
let cached: Promise<Providers> | null = null;

/** Reads which OAuth providers are enabled in the Supabase dashboard (public settings endpoint). */
function fetchProviders(): Promise<Providers> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return Promise.resolve(NONE);
  cached ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => ({ google: !!j?.external?.google, apple: !!j?.external?.apple }))
    .catch(() => {
      cached = null;
      return NONE;
    });
  return cached;
}

/** Social sign-in buttons appear automatically once a provider is switched on in Supabase. */
export function useAuthProviders() {
  const [p, setP] = useState<Providers | null>(null);
  useEffect(() => {
    let on = true;
    void fetchProviders().then((v) => on && setP(v));
    return () => {
      on = false;
    };
  }, []);
  return p;
}
