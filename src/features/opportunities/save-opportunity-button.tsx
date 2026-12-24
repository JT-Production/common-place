"use client";
import { isUuid } from "@/config/backend";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { useOpportunities } from "@/stores/opportunity-store";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useRequireAuth } from "@/features/social/use-require-auth";
import { cn } from "@/lib/utils";

export function SaveOpportunityButton({ opportunityId, className }: { opportunityId: string; className?: string }) {
  const hydrated = useHydrated();
  const saved = useOpportunities((s) => s.saved.includes(opportunityId)) && hydrated;
  const toggle = useOpportunities((s) => s.toggleSave);
  const track = useOpportunityFeed((s) => s.track);
  const guard = useRequireAuth();
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved opportunities" : "Save opportunity"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        guard("Sign in to save opportunities", () => {
          const on = toggle(opportunityId);
          if (on) track("save", opportunityId, /^(ext|cand)/.test(opportunityId) || isUuid(opportunityId));
          toast(on ? "Opportunity saved" : "Removed from saved");
        });
      }}
      className={cn(
        "relative z-10 inline-flex size-9 cursor-pointer items-center justify-center rounded-full border bg-card transition-transform hover:bg-secondary active:scale-90",
        className,
      )}
    >
      <Bookmark className={cn("size-4", saved && "fill-current")} />
    </button>
  );
}
