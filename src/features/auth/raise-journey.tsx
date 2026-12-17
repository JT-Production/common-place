import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Account", "Verify email", "Quick profile", "Your Raise"];

/**
 * Compact progress strip shown when someone arrives from "Start a Raise",
 * so they know signing up is a short detour, not a dead end.
 */
export function RaiseJourney({ current, className }: { current: number; className?: string }) {
  return (
    <nav aria-label="Steps to start a Raise" className={cn("rounded-2xl border bg-card p-3", className)}>
      <p className="px-1 text-xs text-muted-foreground">Starting a Raise is free · about 2 minutes to get set up</p>
      <ol className="mt-2.5 grid grid-cols-4 gap-1.5">
        {STEPS.map((label, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={label} aria-current={active ? "step" : undefined} className="min-w-0">
              <span
                className={cn("block h-1.5 rounded-full", done ? "bg-foreground" : active ? "bg-lime" : "bg-secondary")}
              />
              <span
                className={cn(
                  "mt-1.5 flex items-center gap-1 truncate text-[11px] font-medium",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {done && <Check className="size-3 shrink-0" aria-hidden />}
                <span className="truncate">{label}</span>
                {done && <span className="sr-only">(done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
