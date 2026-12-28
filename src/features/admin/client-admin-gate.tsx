"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { withNext } from "@/lib/redirect";
import { PermissionDenied } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/skeleton";

type GateState = "checking" | "admin" | "denied";

/**
 * Browser-side admin check, used when the server could not see a session cookie for the request (some
 * browsers and embedded previews don't send it). It asks Supabase Auth for the signed-in user and reads
 * `profiles.role`; signed out → sign-in, not an admin → permission denied. Admin data stays protected by
 * row-level security and the `is_admin()` checks inside the admin RPCs either way.
 */
export function ClientAdminGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<GateState>("checking");

  useEffect(() => {
    let active = true;
    void (async () => {
      const sb = getSupabase();
      const { data } = sb ? await sb.auth.getUser() : { data: { user: null } };
      if (!active) return;
      if (!sb || !data.user) {
        router.replace(withNext("/sign-in", pathname));
        return;
      }
      const { data: profile } = await sb
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle<{ role: string }>();
      if (active) setState(profile?.role === "admin" ? "admin" : "denied");
    })();
    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (state === "admin") return <>{children}</>;
  if (state === "denied") return <PermissionDenied className="mx-auto mt-20 max-w-lg" />;
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}
