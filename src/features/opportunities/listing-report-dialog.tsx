"use client";
import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { useSession } from "@/stores/session-store";
import { useFeedActions } from "./use-feed";
import { BACKEND } from "@/config/backend";
import { withNext } from "@/lib/redirect";
import type { ListingReportReason } from "@/types";
import { cn } from "@/lib/utils";

export const listingReportReasons: Record<ListingReportReason, string> = {
  expired: "It's expired or no longer available",
  inaccurate: "Details are wrong (pay, deadline, eligibility…)",
  suspicious: "Looks suspicious or like a scam",
  fee: "It asks applicants to pay a fee",
  duplicate: "It's a duplicate of another listing",
  other: "Something else",
};

/** Lets anyone flag an inaccurate, suspicious or expired listing (Feature Brief §6). Goes to the admin queue. */
export function ListingReportDialog({ listingId, listingTitle }: { listingId: string; listingTitle: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ListingReportReason | "">("");
  const [details, setDetails] = useState("");
  const { report } = useFeedActions();
  const track = useOpportunityFeed((s) => s.track);
  const user = useSession((s) => s.user);
  const pathname = usePathname();
  const [sending, setSending] = useState(false);
  // Real reports need an account (stops anonymous spam); the demo accepts anyone.
  const mustSignIn = BACKEND && user?.authSource !== "supabase";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <Flag className="size-3.5" /> Report this listing
        </button>
      </DialogTrigger>
      <DialogContent
        title="Report this listing"
        description={`What's wrong with “${listingTitle}”? Our team re-checks reported listings.`}
      >
        {mustSignIn ? (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">Sign in to report a listing, so our team can follow up if needed.</p>
            <Button asChild className="w-full">
              <Link href={withNext("/sign-in", pathname)}>Sign in to report</Link>
            </Button>
          </div>
        ) : (
          <>
            <fieldset className="space-y-2">
              <legend className="sr-only">Reason</legend>
              {(Object.entries(listingReportReasons) as [ListingReportReason, string][]).map(([k, label]) => (
                <label
                  key={k}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm",
                    reason === k && "border-foreground bg-secondary",
                  )}
                >
                  <input
                    type="radio"
                    name="listing-reason"
                    value={k}
                    checked={reason === k}
                    onChange={() => setReason(k)}
                    className="accent-[var(--foreground)]"
                  />
                  {label}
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
              disabled={!reason || sending}
              onClick={async () => {
                if (!reason) return;
                setSending(true);
                const sent = await report({
                  listingId,
                  listingTitle,
                  reason,
                  details: details.trim().slice(0, 500) || undefined,
                  reporter: user?.name,
                });
                setSending(false);
                if (!sent) return;
                track("report", listingId, true);
                setOpen(false);
                setReason("");
                setDetails("");
                toast.success("Thanks — report sent", { description: "We'll re-check this listing." });
              }}
            >
              Submit report
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
