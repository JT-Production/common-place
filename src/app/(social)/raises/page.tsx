import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PackageCheck, Receipt, RotateCcw, Truck } from "lucide-react";
import { COMMONPLACE_FULFILMENT, PROOF_DEADLINE_DAYS } from "@/config/fulfilment";
import { PageHeader } from "@/components/shared/headers";
import { SearchBar } from "@/components/shared/search-bar";
import { ExploreView } from "@/features/discovery/explore-view";
import { RaiseGridSkeleton } from "@/components/shared/raise-grid";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Raises" };

const steps = [
  {
    Icon: PackageCheck,
    t: "A specific need",
    d: "Each Raise names the exact item, service or resource — with evidence — approved before it goes live.",
  },
  COMMONPLACE_FULFILMENT
    ? {
        Icon: Truck,
        t: "Fulfilled by Commonplace",
        d: "When fully funded, we buy from a verified partner vendor and pay them directly.",
      }
    : {
        Icon: Receipt,
        t: "Paid to the creator, with proof",
        d: `When funded, the money goes to the creator, who must post a receipt or photo within ${PROOF_DEADLINE_DAYS} days.`,
      },
  {
    Icon: RotateCcw,
    t: "Refunds if it falls short",
    d: "Fixed targets that aren't reached by the deadline are refunded.",
  },
];

export default function RaisesPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Raises"
        title="Back a specific need"
        description="Raises are connected to real profiles. Totals come from completed payments, not pledges."
        actions={
          <Button asChild variant="lime" pill>
            <Link href="/create-raise">Start a Raise</Link>
          </Button>
        }
      />
      <ul className="grid gap-3 sm:grid-cols-3">
        {steps.map(({ Icon, t, d }) => (
          <li key={t} className="flex gap-3 rounded-3xl border bg-card p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{t}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{d}</span>
            </span>
          </li>
        ))}
      </ul>
      <SearchBar className="max-w-xl" placeholder="Search Raises by title, tag or place…" />
      <Suspense fallback={<RaiseGridSkeleton />}>
        <ExploreView />
      </Suspense>
    </div>
  );
}
