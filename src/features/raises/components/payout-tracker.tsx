"use client";
import { AlertTriangle, Check, CircleDashed, Flag, Receipt, RotateCcw, Wallet } from "lucide-react";
import { payoutLabels, payoutSteps, PROOF_DEADLINE_DAYS } from "@/config/fulfilment";
import { SmartImage } from "@/components/shared/smart-image";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Raise } from "@/types";
import { usePayout, type PayoutState } from "../payout";

/** How far along the four steps each stage is (index of the current step; 4 = all done). */
const progress: Record<PayoutState["stage"], number> = {
  collecting: 0,
  awaiting_proof: 2,
  overdue: 2,
  proof_posted: 3,
  flagged: 3,
  proof_accepted: 4,
  refunded: 0,
};

/**
 * MVP payout tracker (COMMONPLACE_FULFILMENT = false): funded → paid out → proof posted → proof checked,
 * plus the proof itself so supporters can see what their money bought.
 */
export function PayoutTracker({
  raise,
  audience = "public",
  className,
}: {
  raise: Raise;
  audience?: "public" | "creator";
  className?: string;
}) {
  const hydrated = useHydrated();
  const p = usePayout(raise);
  // Proofs live in this browser and "overdue" depends on today's date: render after hydration.
  if (!hydrated || p.stage === "collecting") return null;

  if (p.stage === "refunded")
    return (
      <div className={cn("flex items-center gap-3 rounded-2xl border bg-card p-5", className)}>
        <span className="flex size-10 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <RotateCcw className="size-5" />
        </span>
        <div>
          <p className="font-semibold">Refunded</p>
          <p className="text-sm text-muted-foreground">Contributions were returned to supporters.</p>
        </div>
      </div>
    );

  const current = progress[p.stage];
  const dates: Partial<Record<(typeof payoutSteps)[number]["key"], string | undefined>> = {
    funded: p.paidAt,
    paid_out: p.paidAt,
    proof: p.proof?.date,
  };
  const who = audience === "creator" ? "You" : "The creator";

  return (
    <div className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Wallet className="size-4" /> Payout & proof
        </p>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-medium",
            p.stage === "overdue" || p.stage === "flagged"
              ? "bg-destructive/10 text-destructive"
              : p.stage === "proof_accepted"
                ? "bg-success-soft text-success"
                : "bg-secondary text-muted-foreground",
          )}
        >
          {payoutLabels[p.stage]}
        </span>
      </div>

      <ol className="mt-5 grid gap-4 sm:grid-cols-4 sm:gap-2">
        {payoutSteps.map((step, i) => {
          const done = current > i;
          const active = current === i;
          const problem = active && (p.stage === "overdue" || p.stage === "flagged");
          const date = dates[step.key];
          return (
            <li key={step.key} className="flex gap-3 sm:flex-col sm:gap-2">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs",
                  done && "border-transparent bg-success text-white",
                  active && !problem && "border-transparent bg-lime text-lime-foreground",
                  problem && "border-transparent bg-destructive text-white",
                )}
                aria-hidden
              >
                {done ? (
                  <Check className="size-3.5" />
                ) : problem ? (
                  <AlertTriangle className="size-3.5" />
                ) : active ? (
                  <CircleDashed className="size-3.5" />
                ) : (
                  i + 1
                )}
              </span>
              <div className="min-w-0">
                <p className={cn("text-sm font-medium", !done && !active && "text-muted-foreground")}>
                  {step.label}
                  <span className="sr-only">{done ? " (done)" : active ? " (current)" : " (upcoming)"}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {done && date ? formatDate(date, "d MMM") : step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {p.stage === "awaiting_proof" && p.proofDue && (
        <p className="mt-4 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
          Funds were paid out to the creator. {who} must post a receipt or photo by{" "}
          <span className="font-medium text-foreground">{formatDate(p.proofDue)}</span>.
        </p>
      )}
      {p.stage === "overdue" && p.proofDue && (
        <p className="mt-4 flex gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" />
          Proof was due {formatDate(p.proofDue)} ({PROOF_DEADLINE_DAYS} days after payout) and hasn&apos;t been posted.
          {audience === "creator"
            ? " Post it now to avoid restrictions on your account."
            : " Commonplace is following up."}
        </p>
      )}
      {p.stage === "flagged" && (
        <p className="mt-4 flex gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <Flag className="size-3.5 shrink-0" />
          {audience === "creator"
            ? `Commonplace flagged the proof${p.flagReason ? `: ${p.flagReason}` : ""}. Post clearer proof below.`
            : "Commonplace is reviewing this Raise's proof of purchase."}
        </p>
      )}

      {p.proof && (
        <div className="mt-5 border-t pt-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Receipt className="size-4" /> Proof of purchase
            <span className="text-xs font-normal text-muted-foreground">· posted {formatDate(p.proof.date)}</span>
          </p>
          {p.proof.note && <p className="mt-1 text-sm text-muted-foreground">{p.proof.note}</p>}
          {p.proof.images.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {p.proof.images.map((src, i) => (
                <li key={i} className="relative aspect-square overflow-hidden rounded-xl border bg-secondary">
                  <SmartImage
                    src={src}
                    alt={`Proof ${i + 1}`}
                    fill
                    sizes="(max-width:640px) 33vw, 160px"
                    className="object-cover"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
