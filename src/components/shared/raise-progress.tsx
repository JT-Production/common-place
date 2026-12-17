import { Progress } from "@/components/ui/progress";
import { daysLeft, formatMoney, formatNumber, percent } from "@/lib/formatters";
import type { Raise } from "@/types";
import { cn } from "@/lib/utils";

export function RaiseProgress({
  raise,
  size = "sm",
  className,
}: {
  raise: Raise;
  size?: "sm" | "lg";
  className?: string;
}) {
  const pct = percent(raise.raised, raise.goal);
  const left = daysLeft(raise.deadline);
  const timeLabel =
    raise.status === "completed"
      ? "Funded"
      : raise.status === "unsuccessful"
        ? "Refunded"
        : raise.status === "cancelled"
          ? "Cancelled"
          : left === 0
            ? "Ends today"
            : `${left} days left`;
  if (size === "lg")
    return (
      <div className={className}>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-[34px] leading-none font-semibold tracking-tight tabular">
            {formatMoney(raise.raised, raise.currency)}
          </span>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          collected of{" "}
          <span className="font-medium text-foreground tabular">{formatMoney(raise.goal, raise.currency)}</span>{" "}
          {raise.fundingModel === "flexible" ? "flexible target" : "fixed target"}
        </p>
        <Progress value={pct} className="mt-4 h-2" label={`${pct}% funded`} />
        <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-muted-foreground">Funded</dt>
            <dd className="font-semibold tabular">{pct}%</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Supporters</dt>
            <dd className="font-semibold tabular">{formatNumber(raise.contributors)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Time</dt>
            <dd className="font-semibold">{timeLabel}</dd>
          </div>
        </dl>
      </div>
    );
  return (
    <div className={cn("space-y-2", className)}>
      <Progress value={pct} label={`${pct}% funded`} />
      <div className="flex items-center justify-between text-[13px]">
        <span>
          <span className="font-semibold tabular">{formatMoney(raise.raised, raise.currency)}</span>
          <span className="text-muted-foreground"> · {pct}%</span>
        </span>
        <span className="text-muted-foreground">{timeLabel}</span>
      </div>
    </div>
  );
}
