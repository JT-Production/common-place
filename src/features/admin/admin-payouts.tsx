"use client";
import Link from "next/link";
import { BellRing, Check, Eye, Flag } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/headers";
import { StatusPill } from "@/components/shared/status-badge";
import { DemoBanner } from "@/components/shared/demo-banner";
import { SmartImage } from "@/components/shared/smart-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useHydrated } from "@/hooks/use-hydrated";
import { raises } from "@/mocks/raises";
import { getCreator } from "@/mocks/creators";
import { useAdmin } from "@/stores/admin-store";
import { useProofs } from "@/stores/proof-store";
import { calculateFees } from "@/config/fees";
import { payoutLabels, PROOF_DEADLINE_DAYS, type PayoutStage } from "@/config/fulfilment";
import { resolvePayout } from "@/features/raises/payout";
import { formatDate, formatMoney } from "@/lib/formatters";

const queue: PayoutStage[] = ["proof_posted", "overdue", "awaiting_proof", "flagged", "proof_accepted"];

/**
 * Payouts & proof (MVP, COMMONPLACE_FULFILMENT = false). Funded Raises are paid out to the creator, who must
 * post proof of purchase within PROOF_DEADLINE_DAYS. Admins review proof, accept it or flag the Raise,
 * and chase overdue proof.
 */
export function AdminPayouts() {
  const hydrated = useHydrated();
  const { overrides, act } = useAdmin();
  const proofs = useProofs((s) => s.proofs);

  if (!hydrated) return <Skeleton className="h-96 w-full rounded-[28px]" />;

  const rows = raises
    .map((r) => {
      const p = resolvePayout(r, proofs, overrides);
      const fees = calculateFees(r.raised / Math.max(1, r.contributors), false).processing * r.contributors;
      return { ...r, ...p, payout: r.raised - fees, creator: getCreator(r.creatorId)! };
    })
    .filter((r) => queue.includes(r.stage))
    .sort((a, b) => queue.indexOf(a.stage) - queue.indexOf(b.stage));
  const count = (s: PayoutStage) => rows.filter((r) => r.stage === s).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payouts & proof"
        description={`Funded Raises are paid out to the creator, minus fees. Creators must post a receipt or photo within ${PROOF_DEADLINE_DAYS} days. Review proof, accept it, or flag Raises where it's missing or doesn't match the approved need.`}
      />
      <DemoBanner>Payouts are simulated until Phase 4. Decisions here are kept for this session only.</DemoBanner>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["proof_posted", "overdue", "awaiting_proof", "proof_accepted"] as PayoutStage[]).map((s) => (
          <div key={s} className="rounded-2xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{s === "proof_posted" ? "To review" : payoutLabels[s]}</p>
            <p className="mt-1 text-2xl font-semibold tabular">{count(s)}</p>
          </div>
        ))}
      </div>
      <DataTable
        rows={rows}
        searchKeys={(r) => `${r.title} ${r.creator.name}`}
        filters={{
          label: "Status",
          get: (r) => r.stage,
          options: queue.map((s) => ({ label: payoutLabels[s], value: s })),
        }}
        mobileTitle={(r) => <span className="font-medium">{r.title}</span>}
        columns={[
          {
            key: "raise",
            header: "Raise",
            hideOnMobile: true,
            cell: (r) => (
              <Link href={`/raises/${r.slug}`} className="block max-w-[260px] min-w-0 hover:underline">
                <span className="block truncate font-medium">{r.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.creator.name}</span>
              </Link>
            ),
          },
          {
            key: "payout",
            header: "Paid out (est.)",
            cell: (r) => (
              <span>
                <span className="block tabular">{formatMoney(r.payout, r.currency)}</span>
                {r.paidAt && <span className="block text-xs text-muted-foreground">{formatDate(r.paidAt)}</span>}
              </span>
            ),
            sortValue: (r) => r.payout,
          },
          {
            key: "due",
            header: "Proof due",
            cell: (r) =>
              r.proof ? (
                <span className="text-xs text-muted-foreground">Posted {formatDate(r.proof.date)}</span>
              ) : r.proofDue ? (
                <span className={r.stage === "overdue" ? "text-sm font-medium text-destructive" : "text-sm"}>
                  {formatDate(r.proofDue)}
                </span>
              ) : (
                "—"
              ),
            sortValue: (r) => (r.proofDue ? new Date(r.proofDue).getTime() : 0),
          },
          { key: "stage", header: "Status", cell: (r) => <StatusPill value={r.stage} /> },
          {
            key: "act",
            header: "",
            cell: (r) => (
              <div className="flex flex-wrap justify-end gap-1">
                {r.proof && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline">
                        <Eye /> Proof
                      </Button>
                    </DialogTrigger>
                    <DialogContent title={`Proof · ${r.title}`} description={`Approved need: ${r.need.summary}`}>
                      <p className="text-sm">{r.proof.note}</p>
                      <ul className="mt-3 grid grid-cols-2 gap-2">
                        {r.proof.images.map((src, i) => (
                          <li key={i} className="relative aspect-square overflow-hidden rounded-xl border bg-secondary">
                            <SmartImage src={src} alt={`Proof ${i + 1}`} fill sizes="200px" className="object-cover" />
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-xs text-muted-foreground">Posted {formatDate(r.proof.date)}</p>
                    </DialogContent>
                  </Dialog>
                )}
                {(r.stage === "proof_posted" || r.stage === "flagged") && r.proof && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      act(`proof:${r.id}`, "accepted", "Proof of purchase accepted", r.title);
                      toast.success("Proof accepted — supporters notified (simulated)");
                    }}
                  >
                    <Check /> Accept
                  </Button>
                )}
                {r.stage === "overdue" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      act(`remind:${r.id}`, new Date().toISOString(), "Proof reminder sent", r.title);
                      toast("Reminder sent to the creator (simulated)");
                    }}
                  >
                    <BellRing /> Remind
                  </Button>
                )}
                {r.stage !== "flagged" && r.stage !== "proof_accepted" && (
                  <ConfirmDialog
                    requireReason
                    destructive
                    title="Flag this Raise?"
                    description="Use when proof is missing, unclear or doesn't match the approved need. The reason is shown to the creator, who can post new proof. Repeat or serious cases go to enforcement."
                    confirmLabel="Flag"
                    trigger={
                      <Button size="icon-sm" variant="ghost" aria-label={`Flag ${r.title}`}>
                        <Flag />
                      </Button>
                    }
                    onConfirm={(reason) => {
                      useAdmin.setState((s) => ({
                        overrides: { ...s.overrides, [`proofwhy:${r.id}`]: `${new Date().toISOString()}|${reason}` },
                      }));
                      act(`proof:${r.id}`, "flagged", "Raise flagged: proof of purchase", r.title, reason);
                      toast("Raise flagged — the creator was asked for new proof (simulated)");
                    }}
                  />
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
