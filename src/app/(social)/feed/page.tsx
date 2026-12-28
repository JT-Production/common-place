import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { FeedView } from "@/features/social/feed-view";
import { PeopleToFollow } from "@/features/social/people-to-follow";
import { RaisesCloseToTarget } from "@/features/raises/components/raises-close-to-target";
import { openOpportunities, opportunityTypeLabels } from "@/mocks/opportunities";
import { getInstitution } from "@/mocks/institutions";
import { formatDate } from "@/lib/formatters";

export const metadata: Metadata = { title: "Home" };

export default function FeedPage() {
  const closing = [...openOpportunities].sort((a, b) => +new Date(a.closesAt) - +new Date(b.closesAt)).slice(0, 3);

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,640px)_320px] xl:justify-center">
      <div className="min-w-0">
        <h1 className="sr-only">Home feed</h1>
        <FeedView />
      </div>
      <aside className="hidden space-y-5 xl:block" aria-label="Suggestions">
        <PeopleToFollow />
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
        <RaisesCloseToTarget />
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
