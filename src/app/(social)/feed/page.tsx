import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { FeedView } from "@/features/social/feed-view";
import { FollowButton } from "@/features/creators/follow-button";
import { CreatorInline } from "@/components/shared/creator-avatar";
import { CompactRaiseCard } from "@/components/shared/raise-card";
import { creators } from "@/mocks/creators";
import { openOpportunities, opportunityTypeLabels } from "@/mocks/opportunities";
import { getInstitution } from "@/mocks/institutions";
import { raisesService } from "@/services/raises.service";
import { publicRaises } from "@/mocks/raises";
import { formatDate } from "@/lib/formatters";

export const metadata: Metadata = { title: "Home" };

export default function FeedPage() {
  const suggestions = creators.filter((c) => ["c2", "c5", "c8", "c9"].includes(c.id));
  const closing = [...openOpportunities].sort((a, b) => +new Date(a.closesAt) - +new Date(b.closesAt)).slice(0, 3);
  const nearlyThere = publicRaises
    .filter((r) => r.status === "active")
    .sort((a, b) => b.raised / b.goal - a.raised / a.goal)
    .slice(0, 3)
    .map(raisesService.withCreator);

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,640px)_320px] xl:justify-center">
      <div className="min-w-0">
        <h1 className="sr-only">Home feed</h1>
        <FeedView />
      </div>
      <aside className="hidden space-y-5 xl:block" aria-label="Suggestions">
        <section className="rounded-3xl border bg-card p-5">
          <h2 className="font-sans text-sm font-semibold tracking-normal">People to follow</h2>
          <ul className="mt-3 space-y-3">
            {suggestions.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <CreatorInline creator={c} subtitle={c.headline} />
                <FollowButton creatorId={c.id} name={c.name} className="h-8 shrink-0 px-3 text-xs" />
              </li>
            ))}
          </ul>
          <Link
            href="/discover?tab=people"
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium hover:underline"
          >
            Discover more people <ArrowRight className="size-3.5" />
          </Link>
        </section>
        <section className="rounded-3xl border bg-card p-5">
          <h2 className="font-sans text-sm font-semibold tracking-normal">Opportunities closing soon</h2>
          <ul className="mt-3 space-y-1">
            {closing.map((o) => (
              <li key={o.id}>
                <Link href={`/opportunities/${o.slug}`} className="block rounded-xl p-2 hover:bg-secondary">
                  <span className="block truncate text-sm font-medium">{o.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {opportunityTypeLabels[o.type]} · {getInstitution(o.orgId)?.name} ·{" "}
                    {formatDate(o.closesAt, "d MMM")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/opportunities"
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline"
          >
            All opportunities <ArrowRight className="size-3.5" />
          </Link>
        </section>
        <section className="rounded-3xl border bg-card p-4">
          <h2 className="px-1 font-sans text-sm font-semibold tracking-normal">Raises close to target</h2>
          <div className="mt-2">
            {nearlyThere.map((r) => (
              <CompactRaiseCard key={r.id} raise={r} />
            ))}
          </div>
        </section>
        <p className="px-2 text-xs text-muted-foreground">
          Demo content. Messaging is planned for a later phase.{" "}
          <Link href="/guidelines" className="underline">
            Community guidelines
          </Link>
        </p>
      </aside>
    </div>
  );
}
