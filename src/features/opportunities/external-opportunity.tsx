"use client";
import { useEffect } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Globe2,
  Layers,
  MapPin,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { ShareButton } from "@/features/raises/components/raise-actions";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { OpportunityCard, OriginBadge } from "./opportunity-card";
import { OutboundLink } from "./outbound-link";
import { SaveOpportunityButton } from "./save-opportunity-button";
import { ListingReportDialog } from "./listing-report-dialog";
import { fromExternal, isOpen } from "./feed";
import { useExternalState, useFeedItems } from "./use-feed";
import { categoryLabel, STALE_AFTER_DAYS } from "@/config/opportunity-feed";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatDate, relative } from "@/lib/formatters";

const methodLabel = {
  api: "an approved API",
  feed: "a public feed",
  partner: "a content partnership",
  manual: "manual curation",
};

export function ExternalOpportunity({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const ext = useExternalState();
  const listing = ext.getBySlug(slug);
  const listingId = listing?.id;
  const { items } = useFeedItems();
  const isAdmin = useSession((s) => s.user?.role === "admin");
  const track = useOpportunityFeed((s) => s.track);

  useEffect(() => {
    if (hydrated && listingId) track("view", listingId, true);
  }, [hydrated, listingId, track]);

  if (!hydrated || !ext.ready) return <Skeleton className="h-[480px] w-full rounded-[28px]" />;
  const listed = listing ? ext.isListed(listing) : false;
  if (!listing || (!listed && !isAdmin))
    return (
      <EmptyState
        title="This listing isn't available"
        description="It may have been removed after a check, or it hasn't been reviewed yet."
        action={
          <Button asChild>
            <Link href="/opportunities">Browse opportunities</Link>
          </Button>
        }
      />
    );

  const item = fromExternal(listing, ext.checks[listing.id]);
  const src = listing.source ?? {
    name: "an external source",
    domain: new URL(listing.url).hostname,
    method: "manual" as const,
    basis: "",
    homepage: listing.url,
  };
  const host = src.domain;
  const open = isOpen(item);
  const more = items.filter((i) => i.id !== item.id && i.category === item.category && isOpen(i)).slice(0, 2);

  const facts = [
    { Icon: Layers, k: "Category", v: categoryLabel(item.category) },
    { Icon: FileText, k: "Type", v: opportunityTypeLabels[item.type] },
    { Icon: Wallet, k: "Pay", v: item.value },
    { Icon: MapPin, k: "Location", v: `${item.location}${item.remote ? " · Remote OK" : ""}` },
    {
      Icon: CalendarDays,
      k: "Deadline",
      v: item.closesAt ? formatDate(item.closesAt) : "Rolling / not listed",
    },
    { Icon: Globe2, k: "Source", v: `${src.name} (${host})` },
    { Icon: Clock, k: "Last checked", v: item.lastCheckedAt ? relative(item.lastCheckedAt) : "—" },
  ];

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/opportunities" className="hover:text-foreground">
          Opportunities
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="truncate text-foreground">{item.title}</span>
      </nav>

      {!listed && (
        <div role="status" className="rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
          Admin preview — this listing is <strong>not visible</strong> in the public feed ({ext.reviewOf(listing)}
          {ext.removed.includes(listing.id) ? ", removed" : ""}).
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <header className="rounded-[28px] border bg-card p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <OriginBadge item={item} />
              <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-xs font-medium text-info">
                {categoryLabel(item.category)}
              </span>
              {!open && <StatusPill value={item.status} />}
            </div>
            <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{item.title}</h1>
            <p className="mt-2 text-[17px] text-muted-foreground">{item.summary}</p>
            <div className="mt-5 flex items-center gap-3">
              <AuthorAvatar author={{ type: "org", name: item.organisation.name, avatar: "" }} className="size-10" />
              <span>
                <span className="block text-sm font-semibold">{item.organisation.name}</span>
                <span className="block text-xs text-muted-foreground">
                  Listed via {src.name} · {host}
                </span>
              </span>
            </div>
          </header>

          {item.status === "expired" && (
            <Callout tone="neutral" Icon={Clock} title="This opportunity has expired">
              The deadline has passed or the source marked it closed. It&apos;s kept here so saved links still work.
            </Callout>
          )}
          {item.status === "unavailable" && (
            <Callout tone="danger" Icon={AlertTriangle} title="The original listing is unavailable">
              Our last check couldn&apos;t find it on {host}. It may have been filled or taken down.
            </Callout>
          )}
          {open && item.stale && (
            <Callout tone="warning" Icon={AlertTriangle} title="Not recently checked">
              We haven&apos;t confirmed this listing in over {STALE_AFTER_DAYS} days. Check the deadline and details on
              the original page.
            </Callout>
          )}

          <Callout tone="info" Icon={ShieldAlert} title={`Hosted on ${host}, not on Commonplace`}>
            Commonplace found this through {methodLabel[src.method]} with {src.name}. We don&apos;t host, sponsor or
            endorse it — review the details and apply on the official page. Never pay a fee to apply.
          </Callout>

          <section aria-labelledby="about" className="space-y-3">
            <h2 id="about" className="text-lg font-semibold">
              About this opportunity
            </h2>
            {listing.description.map((p, i) => (
              <p key={i} className="text-[15px] leading-7">
                {p}
              </p>
            ))}
            <p className="text-xs text-muted-foreground">
              Summary from {src.name}. The original page is the source of truth.
            </p>
          </section>

          {listing.eligibility && listing.eligibility.length > 0 && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Eligibility (as listed)</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {listing.eligibility.map((e) => (
                  <li key={e} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {e}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {more.length > 0 && (
            <section>
              <h2 className="mb-4 text-lg font-semibold">More in {categoryLabel(item.category)}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {more.map((m) => (
                  <OpportunityCard key={m.id} item={m} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="space-y-5 p-6 lg:sticky lg:top-24">
            <dl className="space-y-3">
              {facts.map(({ Icon, k, v }) => (
                <div key={k} className="flex items-start gap-3 text-sm">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <dt className="w-24 shrink-0 text-muted-foreground">{k}</dt>
                  <dd className="min-w-0 font-medium break-words tabular">{v}</dd>
                </div>
              ))}
            </dl>
            {open ? (
              <OutboundLink url={listing.url} listingId={listing.id} className="w-full" />
            ) : (
              <OutboundLink
                url={listing.url}
                listingId={listing.id}
                variant="outline"
                label="View original page"
                className="w-full"
              />
            )}
            <p className="-mt-2 text-center text-xs text-muted-foreground">Opens {host} in a new tab</p>
            <div className="flex items-center gap-2">
              <SaveOpportunityButton opportunityId={item.id} />
              <ShareButton title={item.title} className="size-9 rounded-full" />
            </div>
            {item.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t pt-4">
                {item.skills.map((s) => (
                  <span key={s} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">
                    {s}
                  </span>
                ))}
              </div>
            )}
            <div className="border-t pt-4">
              <ListingReportDialog listingId={item.id} listingTitle={item.title} />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Callout({
  tone,
  Icon,
  title,
  children,
}: {
  tone: "info" | "warning" | "danger" | "neutral";
  Icon: typeof Clock;
  title: string;
  children: React.ReactNode;
}) {
  const tones = {
    info: "border-info/30 bg-info-soft",
    warning: "border-warning/40 bg-warning-soft",
    danger: "border-destructive/30 bg-destructive/5",
    neutral: "border-border bg-secondary",
  };
  return (
    <div className={`flex gap-3 rounded-2xl border px-4 py-3 ${tones[tone]}`}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="text-sm">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
