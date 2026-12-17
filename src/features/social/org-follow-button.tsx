"use client";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSocial } from "@/stores/social-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useRequireAuth } from "./use-require-auth";

export function OrgFollowButton({ orgId, name, className }: { orgId: string; name: string; className?: string }) {
  const hydrated = useHydrated();
  const following = useSocial((s) => s.followingOrgs.includes(orgId)) && hydrated;
  const toggle = useSocial((s) => s.toggleFollowOrg);
  const guard = useRequireAuth();
  return (
    <Button
      pill
      variant={following ? "outline" : "default"}
      className={className}
      aria-pressed={following}
      onClick={() =>
        guard(`Sign in to follow ${name}`, () => toast(toggle(orgId) ? `Following ${name}` : `Unfollowed ${name}`))
      }
    >
      {following ? (
        <>
          <Check /> Following
        </>
      ) : (
        <>
          <Plus /> Follow
        </>
      )}
    </Button>
  );
}
