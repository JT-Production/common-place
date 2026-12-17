"use client";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useSaved } from "@/stores/saved-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

export function SaveButton({
  raiseId,
  className,
  variant = "overlay",
}: {
  raiseId: string;
  className?: string;
  variant?: "overlay" | "plain";
}) {
  const hydrated = useHydrated();
  const saved = useSaved((s) => s.ids.includes(raiseId)) && hydrated;
  const toggle = useSaved((s) => s.toggle);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save Raise"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toast(toggle(raiseId) ? "Saved to your list" : "Removed from saved");
      }}
      className={cn(
        "inline-flex size-9 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90",
        variant === "overlay"
          ? "bg-white/90 text-[#141414] shadow-sm backdrop-blur hover:bg-white"
          : "border bg-card hover:bg-secondary",
        className,
      )}
    >
      <Heart className={cn("size-4 transition-colors", saved && "fill-[#ef4444] text-[#ef4444]")} />
    </button>
  );
}
