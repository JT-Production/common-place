import Link from "next/link";
import { AlertTriangle, CalendarDays, ExternalLink, Globe2, MapPin, Sparkles, Users } from "lucide-react";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { StatusPill } from "@/components/shared/status-badge";
import { SaveOpportunityButton } from "./save-opportunity-button";
import { daysToDeadline, fromOpportunity, type FeedItem } from "./feed";
import { categoryLabel } from "@/config/opportunity-feed";
import { formatDate, formatNumber, relative } from "@/lib/formatters";
import type { Opportunity } from "@/types";
import { cn } from "@/lib/utils";

/** "On Commonplace" vs "External" — always visible, never colour alone (Feature Brief §4, §6). */
export function OriginBadge({ item, className }: { item: Pick<FeedItem, "origin">; className?: string }) {
  return item.origin === "commonplace" ? (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-lime-foreground",
        className,
      )}
    >
      On Commonplace
    </span>
  ) : (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs font-medium",
        className,
      )}
    >
      <ExternalLink className="size-3" /> External
    </span>
  );
}

export function Deadline({ item }: { item: FeedItem }) {
  const d = daysToDeadline(item);
  if (item.status !== "open") return <StatusPill value={item.status} />;
  if (d === null)
    return (
      <span className="inline-flex items-center gap-1">
        <CalendarDays className="size-3.5" /> Rolling / no deadline listed
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1">
      <CalendarDays className="size-3.5" />
      <span className={cn(d <= 14 && "font-medium text-warning")}>
        {d === 0 ? "Closes today" : `Closes ${formatDate(item.closesAt!, "d MMM")}`}
      </span>
    </span>
  );
}

/** Job-app style card for any feed item: Commonplace or external. */
export function OpportunityCard({
  opportunity,
  item: given,
  reasons,
  className,
}: {
  opportunity?: Opportunity;
  item?: FeedItem;
  /** "Why you're seeing this" (personalised feed). */
  reasons?: string[];
  className?: string;
}) {
  const item = given ?? fromOpportunity(opportunity!);
  const external = item.origin === "external";
  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col rounded-3xl border bg-card p-5 transition-colors hover:border-foreground/20",
        item.status !== "open" && "opacity-80",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AuthorAvatar
          author={{ type: "org", name: item.organisation.name, avatar: item.organisation.logo ?? "" }}
          className="size-11"
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            <span className="truncate">{item.organisation.name}</span>
            {item.organisation.verified && <VerifiedBadge className="[&_svg]:size-3.5" />}
          </p>
          <h3 className="mt-0.5 line-clamp-2 font-sans text-[15px] leading-snug font-semibold tracking-normal">
            <Link href={item.href} className="after:absolute after:inset-0">
              {item.title}
            </Link>
          </h3>
        </div>
        <SaveOpportunityButton opportunityId={item.id} />
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{item.summary}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <OriginBadge item={item} />
        <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-xs font-medium text-info">
          {categoryLabel(item.category)}
        </span>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium tabular">{item.value}</span>
        {item.remote && <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">Remote</span>}
      </div>
      {reasons && reasons.length > 0 && (
        <p className="mt-3 flex items-start gap-1.5 text-xs text-foreground/80">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-lime-foreground dark:text-lime" />
          <span>{reasons.join(" · ")}</span>
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{item.location}</span>
        </span>
        <span className="ml-auto">
          <Deadline item={item} />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        {external ? (
          <>
            <span className="inline-flex items-center gap-1">
              <Globe2 className="size-3.5" /> via {item.source.name}
            </span>
            {item.lastCheckedAt && (
              <span className={cn("ml-auto inline-flex items-center gap-1", item.stale && "text-warning")}>
                {item.stale && <AlertTriangle className="size-3.5" />}
                Checked {relative(item.lastCheckedAt)}
              </span>
            )}
          </>
        ) : (
          <>
            <span>Apply on Commonplace</span>
            {item.applicants !== undefined && (
              <span className="ml-auto inline-flex items-center gap-1 tabular">
                <Users className="size-3.5" /> {formatNumber(item.applicants, true)} applied
              </span>
            )}
          </>
        )}
      </div>
    </article>
  );
}
