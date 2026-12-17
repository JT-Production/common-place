"use client";
import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import { NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApplyCta } from "./apply-cta";
import { opportunityValue } from "./format";
import { useOpportunities } from "@/stores/opportunity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getInstitution } from "@/mocks/institutions";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { formatDate } from "@/lib/formatters";

/** Fallback for opportunities created in this browser (no server record in the demo). */
export function LocalOpportunity({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const o = useOpportunities((s) => s.localOpportunities.find((x) => x.slug === slug));
  const status = useOpportunities((s) => (o ? s.opportunityStatus[o.id] : undefined)) ?? o?.status;
  if (!hydrated) return <Skeleton className="h-96 w-full rounded-3xl" />;
  if (!o || status === "draft" || status === "unpublished")
    return (
      <NoResults
        title="Opportunity not found"
        description="It may have closed, or it was created in a different browser (demo data is stored locally)."
        action={
          <Button asChild variant="outline">
            <Link href="/opportunities">Browse opportunities</Link>
          </Button>
        }
      />
    );
  const org = getInstitution(o.orgId);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="flex items-center gap-2 rounded-2xl bg-sky p-3 text-sm text-sky-foreground">
        <Info className="size-4 shrink-0" /> Created in this browser — visible only here until a backend is connected.
      </p>
      <header className="rounded-[28px] border bg-card p-6">
        <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-xs font-medium text-info">
          {opportunityTypeLabels[o.type]}
        </span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{o.title}</h1>
        <p className="mt-2 text-muted-foreground">{o.summary}</p>
        <p className="mt-3 text-sm">
          {org?.name ?? "Your organisation"} · {opportunityValue(o)} · closes {formatDate(o.closesAt)}
        </p>
        <div className="mt-5 max-w-sm">
          <ApplyCta opportunity={{ ...o, status: status ?? o.status }} />
        </div>
      </header>
      {o.description.map((p, i) => (
        <p key={i} className="text-[15px] leading-7">
          {p}
        </p>
      ))}
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="font-sans text-sm font-semibold tracking-normal">Eligibility</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {o.eligibility.map((e) => (
            <li key={e} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {e}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
