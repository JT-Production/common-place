"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { formatDate } from "@/lib/formatters";
import { isOpen } from "./feed";
import { useFeedItems } from "./use-feed";

/** Home sidebar: the next few open opportunities to close (Commonplace + approved external listings). */
export function ClosingSoon() {
  const { items, ready } = useFeedItems();
  const closing = items
    .filter((i) => isOpen(i) && i.closesAt)
    .sort((a, b) => a.closesAt!.localeCompare(b.closesAt!))
    .slice(0, 3);
  if (ready && closing.length === 0) return null;
  return (
    <section className="rounded-3xl border bg-card p-5">
      <h2 className="font-sans text-sm font-semibold tracking-normal">Opportunities closing soon</h2>
      <ul className="mt-3 space-y-1">
        {closing.map((o) => (
          <li key={o.id}>
            <Link href={o.href} className="block rounded-xl p-2 hover:bg-secondary">
              <span className="block truncate text-sm font-medium">{o.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {opportunityTypeLabels[o.type]} · {o.organisation.name} · {formatDate(o.closesAt!, "d MMM")}
              </span>
            </Link>
          </li>
        ))}
        {!ready && <li className="h-24 animate-pulse rounded-xl bg-secondary" />}
      </ul>
      <Link href="/opportunities" className="mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline">
        All opportunities <ArrowRight className="size-3.5" />
      </Link>
    </section>
  );
}
