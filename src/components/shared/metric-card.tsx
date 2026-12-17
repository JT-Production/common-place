import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Merivo-style metric: label, big tabular number, optional delta + visual. */
export function MetricCard({
  label,
  value,
  delta,
  deltaLabel,
  icon,
  children,
  className,
  tone = "default",
}: {
  label: string;
  value: string;
  delta?: number;
  deltaLabel?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  tone?: "default" | "lime" | "sky";
}) {
  return (
    <Card
      className={cn(
        "flex flex-col p-5",
        tone === "lime" && "border-transparent bg-lime text-lime-foreground",
        tone === "sky" && "border-transparent bg-sky text-sky-foreground",
        className,
      )}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        {icon && (
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-lg [&_svg]:size-4",
              tone === "default" ? "bg-secondary" : "bg-black/10",
            )}
          >
            {icon}
          </span>
        )}
        <span className={tone === "default" ? "text-muted-foreground" : ""}>{label}</span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-[30px] leading-none font-semibold tracking-tight tabular">{value}</p>
          {delta !== undefined && (
            <p className="mt-2 flex items-center gap-1 text-xs">
              <span
                className={cn(
                  "inline-flex items-center font-medium",
                  tone !== "default" ? "" : delta >= 0 ? "text-success" : "text-destructive",
                )}
              >
                {delta >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                {Math.abs(delta)}%
              </span>
              <span className={tone === "default" ? "text-muted-foreground" : "opacity-70"}>{deltaLabel}</span>
            </p>
          )}
        </div>
        {children}
      </div>
    </Card>
  );
}
