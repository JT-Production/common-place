"use client";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSession } from "@/stores/session-store";
import { withNext } from "@/lib/redirect";

/** Returns a guard: runs `fn` when signed in, otherwise nudges to sign in (simulated auth). */
export function useRequireAuth() {
  const user = useSession((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  return (message: string, fn: () => void) => {
    if (user) return fn();
    toast(message, {
      action: { label: "Sign in", onClick: () => router.push(withNext("/sign-in", pathname)) },
    });
  };
}
