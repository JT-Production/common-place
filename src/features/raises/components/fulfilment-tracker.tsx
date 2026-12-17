import { Check, CircleDashed, RotateCcw, Truck } from "lucide-react";
import { fulfilmentLabels, fulfilmentSteps } from "@/config/fulfilment";
import { getVendor } from "@/mocks/vendors";
import { formatDate } from "@/lib/formatters";
import type { Fulfilment } from "@/types";
import { cn } from "@/lib/utils";

const order = fulfilmentSteps.map((s) => s.stage);

/**
 * Public fulfilment tracker (WDP §6.5). Shows that Commonplace — not the recipient —
 * buys the approved items from a partner vendor. Vendor names are shown once assigned.
 */
export function FulfilmentTracker({
  fulfilment,
  showVendor = true,
  className,
}: {
  fulfilment: Fulfilment;
  showVendor?: boolean;
  className?: string;
}) {
  const refund = fulfilment.stage === "refunding" || fulfilment.stage === "refunded";
  const current = order.indexOf(fulfilment.stage);
  const vendor = getVendor(fulfilment.vendorId);
  const lastEvent = fulfilment.events[fulfilment.events.length - 1];

  if (refund)
    return (
      <div className={cn("rounded-2xl border bg-card p-5", className)}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-warning-soft text-warning">
            <RotateCcw className="size-5" />
          </span>
          <div>
            <p className="font-semibold">{fulfilmentLabels[fulfilment.stage]}</p>
            {lastEvent && <p className="text-sm text-muted-foreground">{lastEvent.note}</p>}
          </div>
        </div>
      </div>
    );

  return (
    <div className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Truck className="size-4" /> Fulfilment
        </p>
        {showVendor && (
          <p className="text-xs text-muted-foreground">
            {vendor ? (
              <>
                Partner vendor: <span className="font-medium text-foreground">{vendor.name}</span>
              </>
            ) : (
              "Vendor not yet assigned"
            )}
          </p>
        )}
      </div>
      <ol className="mt-5 grid gap-4 sm:grid-cols-5 sm:gap-2">
        {fulfilmentSteps.map((step, i) => {
          const done = current > i || fulfilment.stage === "fulfilled";
          const active = current === i && fulfilment.stage !== "fulfilled";
          const event = fulfilment.events.find((e) => e.stage === step.stage);
          return (
            <li key={step.stage} className="flex gap-3 sm:flex-col sm:gap-2">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs",
                  done && "border-transparent bg-success text-white",
                  active && "border-transparent bg-lime text-lime-foreground",
                )}
                aria-hidden
              >
                {done ? <Check className="size-3.5" /> : active ? <CircleDashed className="size-3.5" /> : i + 1}
              </span>
              <div className="min-w-0">
                <p className={cn("text-sm font-medium", !done && !active && "text-muted-foreground")}>
                  {step.label}
                  <span className="sr-only">{done ? " (done)" : active ? " (current)" : " (upcoming)"}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {event ? formatDate(event.date, "d MMM") : step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {lastEvent && (
        <p className="mt-4 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">{lastEvent.note}</p>
      )}
    </div>
  );
}
