"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
/** True only after hydration. Use to avoid SSR/client mismatches for browser-only state. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
