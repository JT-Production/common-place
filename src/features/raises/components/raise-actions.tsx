"use client";
import { useState } from "react";
import Link from "next/link";
import { Flag, Share2, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { SaveButton } from "@/components/shared/save-button";
import { formatMoney } from "@/lib/formatters";
import type { CurrencyCode } from "@/types";
import { cn } from "@/lib/utils";

export function ShareButton({ title, className }: { title: string; className?: string }) {
  return (
    <Button
      variant="outline"
      size="icon"
      className={cn("rounded-full", className)}
      aria-label="Share Raise"
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) {
          try {
            await navigator.share({ title, url });
          } catch {
            /* cancelled */
          }
        } else {
          await navigator.clipboard.writeText(url);
          toast.success("Link copied", { icon: <Link2 className="size-4" /> });
        }
      }}
    >
      <Share2 />
    </Button>
  );
}

const reasons = [
  "Misleading or false information",
  "Possible scam or fraud",
  "Prohibited content",
  "Intellectual property",
  "Impersonation",
  "Something else",
];

export type ReportKind = "Raise" | "user" | "post" | "comment" | "opportunity" | "organisation";

export function ReportDialog({
  targetLabel,
  kind = "Raise",
  trigger,
  open: controlledOpen,
  onOpenChange,
}: {
  targetLabel: string;
  kind?: ReportKind;
  /** Custom trigger element (defaults to a small "Report this …" link). Pass `null` when controlled. */
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== null && (
        <DialogTrigger asChild>
          {trigger ?? (
            <button className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
              <Flag className="size-3.5" /> Report this {kind}
            </button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        title={`Report this ${kind}`}
        description={`Tell us what's wrong with “${targetLabel}”. Reports are confidential.`}
      >
        <fieldset className="space-y-2">
          <legend className="sr-only">Reason</legend>
          {reasons.map((r) => (
            <label
              key={r}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm",
                reason === r && "border-foreground bg-secondary",
              )}
            >
              <input
                type="radio"
                name="reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="accent-[var(--foreground)]"
              />{" "}
              {r}
            </label>
          ))}
        </fieldset>
        <Textarea
          className="mt-3 min-h-20"
          placeholder="Add details (optional)"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          aria-label="Details"
        />
        <Button
          className="mt-4 w-full"
          disabled={!reason}
          onClick={() => {
            setOpen(false);
            setReason("");
            setDetails("");
            toast.success("Report submitted", {
              description: "Simulated — reported content goes to the moderation queue for review and action.",
            });
          }}
        >
          Submit report
        </Button>
      </DialogContent>
    </Dialog>
  );
}

const presets = [10, 25, 50, 100];

/** Sticky contribution panel (desktop) — quick amounts link into the checkout flow. */
export function ContributePanelActions({
  raiseId,
  currency,
  disabled,
}: {
  raiseId: string;
  currency: CurrencyCode;
  disabled?: boolean;
}) {
  const [amount, setAmount] = useState<number>(25);
  return (
    <div>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Quick amount">
        {presets.map((p) => (
          <button
            key={p}
            role="radio"
            aria-checked={amount === p}
            disabled={disabled}
            onClick={() => setAmount(p)}
            className={cn(
              "h-10 cursor-pointer rounded-xl border text-sm font-medium tabular transition-colors disabled:opacity-50",
              amount === p ? "border-foreground bg-foreground text-background" : "hover:bg-secondary",
            )}
          >
            {formatMoney(p, currency)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Button asChild={!disabled} variant="lime" size="lg" className="flex-1" disabled={disabled}>
          {disabled ? (
            <span>Raise closed</span>
          ) : (
            <Link href={`/contribute/${raiseId}?amount=${amount}`}>Contribute</Link>
          )}
        </Button>
        <SaveButton raiseId={raiseId} variant="plain" className="size-12 rounded-xl" />
      </div>
    </div>
  );
}
