import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function StepIndicator({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <nav aria-label="Progress" className={className}>
      <p className="mb-2 text-xs text-muted-foreground sm:hidden">
        Step {current + 1} of {steps.length} · <span className="font-medium text-foreground">{steps[current]}</span>
      </p>
      <div className="flex gap-1.5 sm:hidden">
        {steps.map((s, i) => (
          <span key={s} className={cn("h-1 flex-1 rounded-full", i <= current ? "bg-foreground" : "bg-secondary")} />
        ))}
      </div>
      <ol className="hidden items-center gap-2 sm:flex">
        {steps.map((s, i) => (
          <li
            key={s}
            className="flex flex-1 items-center gap-2 last:flex-none"
            aria-current={i === current ? "step" : undefined}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                i < current
                  ? "bg-foreground text-background"
                  : i === current
                    ? "bg-lime text-lime-foreground ring-4 ring-lime/30"
                    : "bg-secondary text-muted-foreground",
              )}
            >
              {i < current ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                "text-xs font-medium whitespace-nowrap",
                // Only the current step is labelled so long flows (8+ steps) still fit.
                i === current ? "hidden text-foreground md:inline" : "sr-only",
              )}
            >
              {s}
            </span>
            {i < steps.length - 1 && (
              <span className={cn("h-px flex-1", i < current ? "bg-foreground" : "bg-border")} />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
