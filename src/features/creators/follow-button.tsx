"use client";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSaved } from "@/stores/saved-store";
import { useHydrated } from "@/hooks/use-hydrated";

export function FollowButton({ creatorId, name, className }: { creatorId: string; name: string; className?: string }) {
  const hydrated = useHydrated();
  const following = useSaved((s) => s.following.includes(creatorId)) && hydrated;
  const toggle = useSaved((s) => s.toggleFollow);
  return (
    <Button
      pill
      variant={following ? "outline" : "default"}
      className={className}
      aria-pressed={following}
      onClick={() => toast(toggle(creatorId) ? `Following ${name}` : `Unfollowed ${name}`)}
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
