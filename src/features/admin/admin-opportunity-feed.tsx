"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Copy,
  Eye,
  Flag,
  MousePointerClick,
  RefreshCw,
  Repeat,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { MetricCard } from "@/components/shared/metric-card";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusPill } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { DemoBanner } from "@/components/shared/demo-banner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminOpportunities } from "./admin-v2";
import { LiveAdminOpportunities } from "./admin-orgs-live";
import { dedupeKey, fromExternal, type FeedItem } from "@/features/opportunities/feed";
import {
  useExternalState,
  useFeedActions,
  useFeedItems,
  useFeedMetrics,
  useListingReports,
} from "@/features/opportunities/use-feed";
import { AddListingForm, AddSourceDialog, SyncFeedsButton } from "./admin-feed-forms";
import { BACKEND } from "@/config/backend";
import { listingReportReasons } from "@/features/opportunities/listing-report-dialog";
import { categoryLabel } from "@/config/opportunity-feed";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { useAdmin } from "@/stores/admin-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatDate, formatNumber, relative } from "@/lib/formatters";
import type { ExternalListing, ExternalSource } from "@/types";

const TABS = ["overview", "review", "add", "listings", "sources", "reports", "commonplace"] as const;
type Tab = (typeof TABS)[number];

export function AdminOpportunitiesHub() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const tab: Tab = TABS.includes(params.get("tab") as Tab) ? (params.get("tab") as Tab) : "overview";
  const ext = useExternalState();
  const reports = useListingReports();
  const pending = ext.listings.filter((l) => ext.reviewOf(l) === "pending");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opportunities"
        description="Commonplace listings and the external Opportunities Feed: review incoming listings, keep them fresh, manage sources and act on reports."
      />
      {BACKEND && ext.error && (
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          Couldn&apos;t load the feed from the database: {ext.error.message}. If the tables don&apos;t exist yet, run{" "}
          <code>supabase/migrations/0003_opportunity_feed.sql</code>.
        </p>
      )}
      <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="review">Review queue{hydrated ? ` · ${pending.length}` : ""}</TabsTrigger>
            <TabsTrigger value="add">Add listing</TabsTrigger>
            <TabsTrigger value="listings">External listings</TabsTrigger>
            <TabsTrigger value="sources">Sources</TabsTrigger>
            <TabsTrigger value="reports">Reports{hydrated ? ` · ${reports.open.length}` : ""}</TabsTrigger>
            <TabsTrigger value="commonplace">On Commonplace</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="overview">
          {hydrated && <Overview pending={pending.length} openReports={reports.open.length} />}
        </TabsContent>
        <TabsContent value="review">{hydrated && <ReviewQueue pending={pending} />}</TabsContent>
        <TabsContent value="add">
          {hydrated && <AddListingForm onAdded={() => router.replace(`${pathname}?tab=review`, { scroll: false })} />}
        </TabsContent>
        <TabsContent value="listings">{hydrated && <ListingsTable />}</TabsContent>
        <TabsContent value="sources">{hydrated && <Sources />}</TabsContent>
        <TabsContent value="reports">{hydrated && <Reports />}</TabsContent>
        <TabsContent value="commonplace">
          {BACKEND ? <LiveAdminOpportunities embedded /> : <AdminOpportunities embedded />}
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ───────────── Overview: listing health + success measures (Brief §8) ───────────── */

function pctChange(cur: number, prev: number) {
  return prev ? Math.round(((cur - prev) / prev) * 100) : 0;
}

function Overview({ pending, openReports }: { pending: number; openReports: number }) {
  const { external, duplicates } = useFeedItems();
  const events = useOpportunityFeed((s) => s.events);
  const metrics = useFeedMetrics();
  const weeks = metrics.weeks;
  const listed = external.length;
  const confirmed = external.filter((i) => i.status === "open" && !i.stale).length;
  const stale = external.filter((i) => i.status === "open" && i.stale).length;
  const expired = external.filter((i) => i.status === "expired").length;
  const unavailable = external.filter((i) => i.status === "unavailable").length;
  const zero = { week: "—", visits: 0, returning: 0, views: 0, saves: 0, outbound: 0, reports: 0 };
  const cur = weeks.at(-1) ?? zero;
  const prev = weeks.at(-2) ?? zero;
  const ratio = (a: number, b: number) => (b ? a / b : 0);
  const maxVisits = Math.max(1, ...weeks.map((x) => x.visits));
  const count = (t: string) => events.filter((e) => e.t === t).length;
  const visitDays = new Set(events.filter((e) => e.t === "visit").map((e) => new Date(e.at).toDateString())).size;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 font-sans text-base font-semibold tracking-normal">Listing health</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Confirmed active"
            value={listed ? `${Math.round((confirmed / listed) * 100)}%` : "—"}
            icon={<CheckCircle2 />}
            tone="lime"
          >
            <p className="mt-2 text-xs">
              {confirmed} of {listed} external listings open and checked in the last 7 days
            </p>
          </MetricCard>
          <MetricCard label="Needs a re-check" value={String(stale)} icon={<RefreshCw />}>
            <p className="mt-2 text-xs text-muted-foreground">Open, but not checked recently</p>
          </MetricCard>
          <MetricCard label="Expired / unavailable" value={`${expired} / ${unavailable}`} icon={<AlertTriangle />}>
            <p className="mt-2 text-xs text-muted-foreground">Labelled clearly; hidden from “Open now”</p>
          </MetricCard>
          <MetricCard label="Duplicates merged" value={String(duplicates.length)} icon={<Copy />}>
            <p className="mt-2 text-xs text-muted-foreground">
              {pending} awaiting review · {openReports} open reports
            </p>
          </MetricCard>
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-sans text-base font-semibold tracking-normal">Success measures · week of {cur.week}</h2>
          <span className="text-xs text-muted-foreground">
            vs. previous week · {metrics.live ? "live from opportunity_events" : "demo figures"}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard
            label="Weekly visits"
            value={formatNumber(cur.visits)}
            delta={pctChange(cur.visits, prev.visits)}
            icon={<Users />}
          />
          <MetricCard
            label="Repeat visitors"
            value={`${Math.round(ratio(cur.returning, cur.visits) * 100)}%`}
            delta={pctChange(ratio(cur.returning, cur.visits), ratio(prev.returning, prev.visits))}
            icon={<Repeat />}
          />
          <MetricCard
            label="Opportunities viewed"
            value={formatNumber(cur.views)}
            delta={pctChange(cur.views, prev.views)}
            icon={<Eye />}
          />
          <MetricCard
            label="Saves"
            value={formatNumber(cur.saves)}
            delta={pctChange(cur.saves, prev.saves)}
            icon={<Bookmark />}
          />
          <MetricCard
            label="Outbound clicks"
            value={formatNumber(cur.outbound)}
            delta={pctChange(cur.outbound, prev.outbound)}
            icon={<MousePointerClick />}
          >
            <p className="mt-2 text-xs text-muted-foreground">
              {Math.round(ratio(cur.outbound, cur.views) * 100)}% of views click through to apply
            </p>
          </MetricCard>
          <MetricCard
            label="Report rate"
            value={`${(ratio(cur.reports, cur.views) * 1000).toFixed(1)}‰`}
            icon={<Flag />}
          >
            <p className="mt-2 text-xs text-muted-foreground">Reports per 1,000 views ({cur.reports} this week)</p>
          </MetricCard>
        </div>
        <div className="mt-4 rounded-3xl border bg-card p-5">
          <h3 className="font-sans text-sm font-semibold tracking-normal">Weekly visits</h3>
          <ul className="mt-3 space-y-2">
            {weeks.map((w) => (
              <li key={w.week} className="grid grid-cols-[4rem_1fr_3.5rem] items-center gap-3 text-sm">
                <span className="text-muted-foreground">{w.week}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-foreground"
                    style={{ width: `${(w.visits / maxVisits) * 100}%` }}
                  />
                </span>
                <span className="text-right tabular">{formatNumber(w.visits)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {!metrics.live && (
        <section className="rounded-3xl border bg-card p-5">
          <h2 className="font-sans text-sm font-semibold tracking-normal">Tracked in this browser</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Live events from the feed, proving the tracking hooks work. In production these go to an{" "}
            <code>opportunity_events</code> table.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            {(
              [
                ["Visit days", visitDays],
                ["Views", count("view")],
                ["Saves", count("save")],
                ["Outbound clicks", count("outbound")],
                ["Reports", count("report")],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-secondary/60 p-3">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="mt-1 text-xl font-semibold tabular">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}

/* ───────────── Review queue (MVP: manual / semi-automated review) ───────────── */

const FEE_PATTERN = /\b(fee|pay\s+₦?\$?\d|unlock|registration\s+fee|guaranteed)\b/i;

function flagsFor(l: ExternalListing, listed: FeedItem[], getSource: (id: string) => ExternalSource | undefined) {
  const flags: { tone: "danger" | "warning" | "neutral"; text: string }[] = [];
  const text = [l.title, l.summary, ...l.description].join(" ");
  if (FEE_PATTERN.test(text)) flags.push({ tone: "danger", text: "Mentions a fee or guaranteed income — likely scam" });
  const dup = listed.find(
    (i) => i.id !== l.id && dedupeKey(i) === dedupeKey({ title: l.title, organisation: { name: l.organisation } }),
  );
  if (dup)
    flags.push({
      tone: "warning",
      text: `Possible duplicate of “${dup.title}” (${dup.origin === "commonplace" ? "On Commonplace" : `via ${dup.source.name}`})`,
    });
  const src = getSource(l.sourceId);
  if (src?.status === "probation") flags.push({ tone: "warning", text: `${src.name} is on probation` });
  if (!l.closesAt) flags.push({ tone: "neutral", text: "No deadline listed" });
  return { flags, dup };
}

function ReviewQueue({ pending }: { pending: ExternalListing[] }) {
  const actions = useFeedActions();
  const ext = useExternalState();
  const review = ext.review;
  const { items } = useFeedItems();
  const act = useAdmin((s) => s.act);
  const decided = ext.listings
    .filter((l) => review[l.id])
    .sort((a, b) => +new Date(review[b.id]!.at) - +new Date(review[a.id]!.at))
    .slice(0, 30);

  return (
    <div className="space-y-6">
      <DemoBanner>
        Listings from probation sources (and the Add listing tab) wait here until an admin approves them. Feed items
        from trusted sources publish automatically.{" "}
        {BACKEND ? "Every decision is saved and audit-logged." : "Decisions are saved in this browser for the demo."}
      </DemoBanner>
      {pending.length === 0 ? (
        <EmptyState title="Queue is clear" description="New listings from sources will appear here for review." />
      ) : (
        <ul className="space-y-4">
          {pending.map((l) => {
            const item = fromExternal(l);
            const { flags, dup } = flagsFor(l, items, ext.getSource);
            return (
              <li key={l.id} className="rounded-3xl border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      {l.organisation} · via {l.source?.name ?? ext.getSource(l.sourceId)?.name} · fetched{" "}
                      {relative(l.fetchedAt)}
                    </p>
                    <h3 className="mt-0.5 font-sans text-base font-semibold tracking-normal">{l.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{l.summary}</p>
                  </div>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={item.href}>Preview</Link>
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-info-soft px-2.5 py-0.5 font-medium text-info">
                    {categoryLabel(item.category)}
                  </span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5">{item.value}</span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5">{item.location}</span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5">
                    {l.closesAt ? `Closes ${formatDate(l.closesAt, "d MMM")}` : "Rolling"}
                  </span>
                  <a
                    href={l.url}
                    className="truncate rounded-full border px-2.5 py-0.5 text-muted-foreground"
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {new URL(l.url).hostname}
                  </a>
                </div>
                {flags.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {flags.map((f) => (
                      <li
                        key={f.text}
                        className={
                          f.tone === "danger"
                            ? "text-xs font-medium text-destructive"
                            : f.tone === "warning"
                              ? "text-xs text-warning"
                              : "text-xs text-muted-foreground"
                        }
                      >
                        <AlertTriangle className="mr-1 inline size-3.5" />
                        {f.text}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!(await actions.decide(l.id, "approved"))) return;
                      act(`feed:${l.id}`, "approved", "Approved external listing", l.title);
                      toast.success("Approved — now in the feed");
                    }}
                  >
                    Approve
                  </Button>
                  {dup && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        if (!(await actions.decide(l.id, "duplicate", `Duplicate of ${dup.title}`))) return;
                        act(`feed:${l.id}`, "duplicate", "Marked listing as duplicate", l.title);
                        toast("Marked as duplicate");
                      }}
                    >
                      Mark duplicate
                    </Button>
                  )}
                  <ConfirmDialog
                    requireReason
                    destructive
                    title="Reject this listing?"
                    description="It won't appear in the feed. The reason helps tune the source's filters."
                    confirmLabel="Reject"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Reject
                      </Button>
                    }
                    onConfirm={async (r) => {
                      if (!(await actions.decide(l.id, "rejected", r))) return;
                      act(`feed:${l.id}`, "rejected", "Rejected external listing", l.title, r);
                      toast("Rejected");
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {decided.length > 0 && (
        <section>
          <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">
            {BACKEND ? "Recently reviewed" : "Reviewed in this browser"}
          </h2>
          <ul className="divide-y rounded-3xl border bg-card">
            {decided.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="min-w-0 truncate">{l.title}</span>
                <span className="flex items-center gap-3">
                  {review[l.id]?.reason && (
                    <span className="hidden max-w-[16rem] truncate text-xs text-muted-foreground sm:inline">
                      {review[l.id]!.reason}
                    </span>
                  )}
                  <StatusPill value={review[l.id]!.decision} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ───────────── External listings: freshness checks ───────────── */

function ListingsTable() {
  const ext = useExternalState();
  const actions = useFeedActions();
  const act = useAdmin((s) => s.act);
  const { all } = useListingReports();
  const rows = ext.listings
    .filter((l) => ext.reviewOf(l) === "approved")
    .map((l) => {
      const item = fromExternal(l, ext.checks[l.id]);
      const removed = ext.removed.includes(l.id);
      return {
        ...item,
        removed,
        paused: ext.sourceOf(l.sourceId) === "paused",
        state: removed ? "removed" : item.status,
        reports: all.filter((r) => r.listingId === l.id).length,
      };
    });

  return (
    <DataTable
      rows={rows}
      searchKeys={(r) => `${r.title} ${r.organisation.name} ${r.source.name}`}
      filters={{
        label: "Status",
        get: (r) => r.state,
        options: ["open", "expired", "unavailable", "removed"].map((v) => ({
          value: v,
          label: v[0]!.toUpperCase() + v.slice(1),
        })),
      }}
      mobileTitle={(r) => <span className="font-medium">{r.title}</span>}
      columns={[
        {
          key: "title",
          header: "Listing",
          hideOnMobile: true,
          cell: (r) => (
            <span className="block max-w-[260px] min-w-0">
              <Link href={r.href} className="block truncate font-medium hover:underline">
                {r.title}
              </Link>
              <span className="block text-xs text-muted-foreground">{r.organisation.name}</span>
            </span>
          ),
        },
        {
          key: "source",
          header: "Source",
          cell: (r) => (
            <span>
              {r.source.name}
              {r.paused && <span className="block text-xs text-warning">Source paused</span>}
            </span>
          ),
        },
        {
          key: "status",
          header: "Status",
          cell: (r) => (
            <span className="flex flex-wrap items-center gap-1">
              <StatusPill value={r.state} />
              {r.stale && r.state === "open" && <span className="text-xs text-warning">stale</span>}
            </span>
          ),
        },
        {
          key: "checked",
          header: "Last checked",
          cell: (r) => (r.lastCheckedAt ? relative(r.lastCheckedAt) : "—"),
          sortValue: (r) => r.lastCheckedAt ?? "",
        },
        {
          key: "reports",
          header: "Reports",
          cell: (r) => <span className="tabular">{r.reports}</span>,
          sortValue: (r) => r.reports,
        },
        {
          key: "act",
          header: "",
          cell: (r) =>
            r.removed ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => (await actions.restore(r.id)) && toast("Restored to the feed")}
              >
                Restore
              </Button>
            ) : (
              <span className="flex flex-wrap justify-end gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!(await actions.check(r.id, "active"))) return;
                    act(`feed:${r.id}`, "checked", "Confirmed external listing active", r.title);
                    toast.success(BACKEND ? "Checked — marked active" : "Checked — confirmed active (simulated)");
                  }}
                >
                  <RefreshCw /> Re-check
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!(await actions.check(r.id, "expired"))) return;
                    act(`feed:${r.id}`, "expired", "Marked external listing expired", r.title);
                    toast("Marked expired");
                  }}
                >
                  Expire
                </Button>
                <ConfirmDialog
                  requireReason
                  destructive
                  title="Remove this listing?"
                  description="It disappears from the feed. People who saved it will see it as unavailable."
                  confirmLabel="Remove"
                  trigger={
                    <Button size="sm" variant="ghost">
                      Remove
                    </Button>
                  }
                  onConfirm={async (reason) => {
                    if (!(await actions.remove(r.id, reason))) return;
                    act(`feed:${r.id}`, "removed", "Removed external listing", r.title, reason);
                    toast("Removed from the feed");
                  }}
                />
              </span>
            ),
        },
      ]}
    />
  );
}

/* ───────────── Sources ───────────── */

const methodNames = { api: "API", feed: "RSS / feed", partner: "Partnership", manual: "Manual curation" };

function Sources() {
  const ext = useExternalState();
  const actions = useFeedActions();
  const setStatus = (id: string, status: ExternalSource["status"]) => actions.setSourceStatus(id, status);
  const act = useAdmin((s) => s.act);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Only sources with an API, feed, partnership or written permission are listed. Paused sources&apos; listings
          are hidden from the feed immediately.
        </p>
        <div className="flex gap-2">
          <SyncFeedsButton />
          <AddSourceDialog />
        </div>
      </div>
      {ext.sources.length === 0 && (
        <EmptyState
          title="No sources yet"
          description="Add the first source you have permission to list (an API, RSS feed, partnership or written OK)."
        />
      )}
      <ul className="grid gap-4 lg:grid-cols-2">
        {ext.sources.map((src) => {
          const status = ext.sourceOf(src.id);
          const listings = ext.listings.filter((l) => l.sourceId === src.id && ext.reviewOf(l) === "approved");
          const active = listings.filter((l) => fromExternal(l, ext.checks[l.id]).status === "open").length;
          return (
            <li key={src.id} className="flex flex-col rounded-3xl border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-sans text-base font-semibold tracking-normal">{src.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {src.domain} · {methodNames[src.method]} · checked every {src.checkEveryHours}h
                  </p>
                </div>
                <StatusPill value={status} />
              </div>
              <p className="mt-3 text-sm">{src.basis}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {src.categories.map((c) => (
                  <span key={c} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">
                    {categoryLabel(c)}
                  </span>
                ))}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Listed</dt>
                  <dd className="font-semibold tabular">{listings.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Active</dt>
                  <dd className="font-semibold tabular">
                    {listings.length ? `${Math.round((active / listings.length) * 100)}%` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Last sync</dt>
                  <dd className="font-semibold">{relative(src.lastSyncAt)}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {status === "paused" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      if (!(await setStatus(src.id, "trusted"))) return;
                      act(`src:${src.id}`, "trusted", "Resumed source", src.name);
                      toast.success(`${src.name} resumed`);
                    }}
                  >
                    Resume
                  </Button>
                ) : (
                  <ConfirmDialog
                    requireReason
                    title={`Pause ${src.name}?`}
                    description="All of its listings are hidden from the feed until you resume it."
                    confirmLabel="Pause source"
                    trigger={
                      <Button size="sm" variant="outline">
                        Pause
                      </Button>
                    }
                    onConfirm={async (r) => {
                      if (!(await setStatus(src.id, "paused"))) return;
                      act(`src:${src.id}`, "paused", "Paused source", src.name, r);
                      toast(`${src.name} paused`);
                    }}
                  />
                )}
                {status === "probation" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (!(await setStatus(src.id, "trusted"))) return;
                      act(`src:${src.id}`, "trusted", "Promoted source to trusted", src.name);
                      toast.success(`${src.name} is now trusted`);
                    }}
                  >
                    Mark trusted
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ───────────── Reports ───────────── */

function Reports() {
  const { all, status } = useListingReports();
  const actions = useFeedActions();
  const ext = useExternalState();
  const act = useAdmin((s) => s.act);
  const open = all.filter((r) => !status[r.id]);
  const closed = all.filter((r) => status[r.id]);
  if (!all.length) return <EmptyState title="No reports" description="Reports from users about listings land here." />;
  return (
    <div className="space-y-6">
      {open.length === 0 ? (
        <EmptyState title="All reports handled" description="Nice — nothing waiting." />
      ) : (
        <ul className="space-y-3">
          {open.map((r) => {
            const l = ext.getById(r.listingId);
            const href = l ? `/opportunities/${l.slug}` : "#";
            return (
              <li key={r.id} className="rounded-3xl border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      {r.reporter ?? "Anonymous"} · {relative(r.at)}
                    </p>
                    <Link href={href} className="font-medium hover:underline">
                      {r.listingTitle}
                    </Link>
                  </div>
                  <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium">
                    {listingReportReasons[r.reason]}
                  </span>
                </div>
                {r.details && <p className="mt-2 text-sm text-muted-foreground">“{r.details}”</p>}
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      if (!(await actions.check(r.listingId, "active"))) return;
                      if (!(await actions.resolveReport(r.id, "dismissed"))) return;
                      act(
                        `feed:${r.listingId}`,
                        "checked",
                        "Re-checked reported listing — still active",
                        r.listingTitle,
                      );
                      toast("Re-checked — still active. Report dismissed.");
                    }}
                  >
                    Re-check & keep
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      if (!(await actions.check(r.listingId, "expired"))) return;
                      if (!(await actions.resolveReport(r.id, "actioned"))) return;
                      act(`feed:${r.listingId}`, "expired", "Marked reported listing expired", r.listingTitle);
                      toast("Marked expired");
                    }}
                  >
                    Mark expired
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={async () => {
                      if (!(await actions.remove(r.listingId, listingReportReasons[r.reason]))) return;
                      if (!(await actions.resolveReport(r.id, "actioned"))) return;
                      act(
                        `feed:${r.listingId}`,
                        "removed",
                        "Removed reported listing",
                        r.listingTitle,
                        listingReportReasons[r.reason],
                      );
                      toast("Listing removed");
                    }}
                  >
                    Remove listing
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => (await actions.resolveReport(r.id, "dismissed")) && toast("Dismissed")}
                  >
                    Dismiss
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {closed.length > 0 && (
        <section>
          <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">Resolved</h2>
          <ul className="divide-y rounded-3xl border bg-card">
            {closed.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="min-w-0 truncate">
                  {r.listingTitle} <span className="text-muted-foreground">· {listingReportReasons[r.reason]}</span>
                </span>
                <StatusPill value={status[r.id]!} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
