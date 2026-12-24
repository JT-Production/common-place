"use client";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSaved } from "@/stores/saved-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useRequireAuth } from "@/features/social/use-require-auth";
import { useSession } from "@/stores/session-store";
import { BACKEND, isUuid } from "@/config/backend";

export function FollowButton({ creatorId, name, className }: { creatorId: string; name: string; className?: string }) {
  const hydrated = useHydrated();
  const following = useSaved((s) => s.following.includes(creatorId)) && hydrated;
  const toggle = useSaved((s) => s.toggleFollow);
  const guard = useRequireAuth();
  const isMe = useSession((s) => !!s.user && (s.user.id === creatorId || s.user.creatorId === creatorId));
  // Real accounts can only follow real people (demo people have no database row).
  const unavailable = BACKEND && !isUuid(creatorId);
  if (isMe || (unavailable && hydrated)) return null;
  return (
    <Button
      pill
      variant={following ? "outline" : "default"}
      className={className}
      aria-pressed={following}
      onClick={() =>
        guard(`Sign in to follow ${name}`, () => toast(toggle(creatorId) ? `Following ${name}` : `Unfollowed ${name}`))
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
