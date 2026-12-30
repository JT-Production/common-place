"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { EmptyState } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import { useResolveFeedItem } from "@/features/opportunities/use-feed";
import { useMyApplications, useMyApplicationsReady } from "@/features/opportunities/use-my-applications";
import { useOpportunities } from "@/stores/opportunity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useResolveOpportunity } from "@/features/opportunities/use-resolve-opportunity";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { getInstitution } from "@/mocks/institutions";
import { formatDate } from "@/lib/formatters";
import type { ApplicationStatus } from "@/types";
import { cn } from "@/lib/utils";

/** Creator opportunity dashboard (PD §6): saved, applied, shortlisted, accepted, completed. */
const stages: { id: string; label: string; match: ApplicationStatus[] }[] = [
  { id: "applied", label: "Applied", match: ["submitted", "under_review"] },
  { id: "shortlisted", label: "Shortlisted", match: ["shortlisted"] },
  { id: "accepted", label: "Accepted", match: ["accepted"] },
  { id: "completed", label: "Completed", match: ["completed"] },
  { id: "closed", label: "Not selected / withdrawn", match: ["rejected", "withdrawn"] },
];

export default function ApplicationsPage() {
  return (
    <Suspense>
      <Applications />
    </Suspense>
  );
}

function Applications() {
  const initialStage = useSearchParams().get("stage");
  const hydrated = useHydrated();
  const apps = useMyApplications();
  const ready = useMyApplicationsReady();
  const saved = useOpportunities((s) => s.saved);
  const getOpportunity = useResolveOpportunity();
  const resolveFeed = useResolveFeedItem();
  const [filter, setFilter] = useState<string>(stages.some((x) => x.id === initialStage) ? initialStage! : "all");
  const savedOpps = saved.map((id) => resolveFeed(id)).filter((o) => !!o);
  const list =
    filter === "all" ? apps : apps.filter((a) => stages.find((s) => s.id === filter)?.match.includes(a.status));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Track opportunities you've saved and applied for."
        actions={
          <Button asChild variant="outline">
            <Link href="/opportunities">Browse opportunities</Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Saved" value={hydrated ? savedOpps.length : 0} />
        {stages.slice(0, 4).map((s) => (
          <Stat key={s.id} label={s.label} value={apps.filter((a) => s.match.includes(a.status)).length} />
        ))}
        <Stat label="Not selected" value={apps.filter((a) => a.status === "rejected").length} />
      </div>

      <div
        className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        role="group"
        aria-label="Filter applications"
      >
        {[{ id: "all", label: "All" }, ...stages].map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={filter === s.id}
            onClick={() => setFilter(s.id)}
            className={cn(
              "h-9 shrink-0 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap",
              filter === s.id ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {!ready ? (
        <div className="h-40 animate-pulse rounded-3xl bg-secondary" />
      ) : list.length === 0 ? (
        <EmptyState
          title="No applications here"
          description="When you apply for an opportunity, you'll track it here."
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
          {list.map((a) => {
            const o = a.opportunity ?? getOpportunity(a.opportunityId);
            const org = o ? (o.org ?? getInstitution(o.orgId)) : undefined;
            if (!o || !org) return null;
            return (
              <li key={a.id}>
                <Link href={`/applications/${a.id}`} className="flex items-center gap-4 p-4 hover:bg-secondary/60">
                  <AuthorAvatar author={{ type: "org", name: org.name, avatar: org.logo }} className="size-11" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{o.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {org.name} · {opportunityTypeLabels[o.type]} · applied {formatDate(a.submittedAt, "d MMM")}
                    </p>
                  </div>
                  <StatusPill value={a.status} />
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {hydrated && savedOpps.length > 0 && (
        <section>
          <h2 className="mb-3 font-sans text-base font-semibold tracking-normal">Saved opportunities</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {savedOpps.map((o) => (
              <OpportunityCard key={o.id} item={o} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular">{value}</p>
    </div>
  );
}
