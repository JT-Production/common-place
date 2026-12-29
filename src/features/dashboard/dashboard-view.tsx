"use client";
import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  HandCoins,
  Megaphone,
  Plus,
  Share2,
  Users,
  Wallet,
  Bell,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { MetricCard } from "@/components/shared/metric-card";
import { DotChart } from "@/components/shared/dot-chart";
import { CompactRaiseCard, RaiseCard } from "@/components/shared/raise-card";
import { EmptyState } from "@/components/shared/states";
import { RaiseStatusBadge } from "@/components/shared/status-badge";
import { useMyData } from "./use-my-data";
import { useNotifications } from "@/features/notifications/use-notifications";
import { combinedSeries } from "@/mocks/analytics";
import { recentContributionsFor } from "@/mocks/contributions";
import { queryRaises } from "@/services/raises.service";
import { usePublicRaises } from "@/features/raises/use-raises";
import { BACKEND } from "@/config/backend";
import { useMyApplications } from "@/features/opportunities/use-my-applications";
import { useOpportunities } from "@/stores/opportunity-store";
import { daysLeft, formatDate, formatMoney, formatNumber, percent, relative, now } from "@/lib/formatters";

/** The last `days` days with no amounts (real data before payments exist). */
function zeroSeries(days: number) {
  const end = now();
  return Array.from({ length: days }, (_, i) => ({
    date: new Date(+end - (days - 1 - i) * 864e5).toISOString().slice(0, 10),
    amount: 0,
  }));
}

function greeting() {
  const h = now().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function DashboardView() {
  const { user, myRaises, contributions, saved } = useMyData();
  const applied = useMyApplications();
  const savedOpportunities = useOpportunities((s) => s.saved.length);
  const { items: notifications } = useNotifications();
  const { raises: publicRaises } = usePublicRaises();
  if (!user) return null;

  const live = myRaises.filter((r) => r.status === "active");
  const primary = live[0];
  const liveIds = live.map((r) => r.id);
  // Real data: contributions arrive with payments (Phase 4), so the chart is empty until then.
  const series = BACKEND ? zeroSeries(30) : combinedSeries(liveIds, 30);
  const last7 = series.slice(-7).reduce((a, p) => a + p.amount, 0);
  const prev7 = series.slice(-14, -7).reduce((a, p) => a + p.amount, 0);
  const delta = prev7 ? Math.round(((last7 - prev7) / prev7) * 100) : 0;
  const totalRaised = live.reduce((a, r) => a + r.raised, 0);
  const supporters = live.reduce((a, r) => a + r.contributors, 0);
  const given = contributions
    .filter((c) => c.status === "succeeded" && c.currency === "USD")
    .reduce((a, c) => a + c.amount, 0);
  const backedCount = new Set(contributions.filter((c) => c.status === "succeeded").map((c) => c.raiseId)).size;
  const recent = primary && !BACKEND ? recentContributionsFor(primary.id, 4) : [];
  const recommended = BACKEND
    ? publicRaises.filter((r) => r.status === "active" && r.creatorId !== user.id).slice(0, 3)
    : queryRaises({ sort: "trending", pageSize: 6 })
        .items.filter((r) => r.creatorId !== user.creatorId)
        .slice(0, 3);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">
            {greeting()}, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {live.length} live {live.length === 1 ? "Raise" : "Raises"} · {unread} unread{" "}
            {unread === 1 ? "notification" : "notifications"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" pill>
            <Link href="/raises">Explore</Link>
          </Button>
          <Button asChild pill>
            <Link href="/create-raise">
              <Plus /> New Raise
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Hero Raise card */}
        {primary ? (
          <Card className="relative overflow-hidden border-transparent bg-gradient-to-br from-sky via-card to-card p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-medium ring-1 ring-border">
                <span className="size-1.5 rounded-full bg-funding" /> Your live Raise ·{" "}
                {daysLeft(primary.deadline) ?? "∞"} days left
              </span>
              <span className="rounded-full bg-card px-3 py-1 text-xs font-medium ring-1 ring-border">
                {formatNumber(primary.contributors)} supporters
              </span>
            </div>
            <h2 className="mt-5 max-w-xl text-2xl leading-tight font-semibold tracking-tight sm:text-[28px]">
              {primary.title}
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <p className="font-display text-4xl font-semibold tracking-tight tabular">
                  {formatMoney(primary.raised, primary.currency)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  of {formatMoney(primary.goal, primary.currency)} ·{" "}
                  <span className="font-medium text-foreground">{percent(primary.raised, primary.goal)}%</span>
                </p>
                <Progress value={percent(primary.raised, primary.goal)} className="mt-4 h-2 max-w-md bg-card" />
              </div>
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  {recent.map((c) => (
                    <Avatar
                      key={c.id}
                      src={c.contributorAvatar}
                      name={c.contributorName}
                      className="size-8 ring-2 ring-card"
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild variant="lime" pill>
                <Link href={`/my-raises/${primary.id}?tab=updates`}>
                  <Megaphone /> Post update
                </Link>
              </Button>
              <Button asChild variant="outline" pill>
                <Link href={`/my-raises/${primary.id}`}>
                  Analytics <ArrowUpRight />
                </Link>
              </Button>
              <Button asChild variant="ghost" pill>
                <Link href={`/raises/${primary.slug}`}>
                  <Share2 /> View public page
                </Link>
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="flex flex-col justify-center bg-gradient-to-br from-lime-soft to-card p-8 lg:col-span-8">
            <Sparkles className="size-6" />
            <h2 className="mt-4 text-2xl font-semibold">Start your first Raise</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Tell people what you&apos;re building and what you need. It&apos;s free.
            </p>
            <Button asChild variant="lime" className="mt-6 w-fit">
              <Link href="/create-raise">Start a Raise</Link>
            </Button>
          </Card>
        )}

        {/* Activity */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <Link href="/notifications" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "/notifications"} className="flex gap-3 rounded-xl p-2 hover:bg-secondary">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
                      {n.type === "contribution" ? (
                        <HandCoins className="size-3.5" />
                      ) : n.type === "update" ? (
                        <Megaphone className="size-3.5" />
                      ) : n.type === "social" ? (
                        <Users className="size-3.5" />
                      ) : (
                        <Bell className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13px] font-medium">
                        {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-orange" aria-label="Unread" />}
                        <span className="truncate">{n.title}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{relative(n.date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Metrics */}
        <MetricCard
          className="lg:col-span-4"
          label="Raised · live Raises"
          value={formatMoney(totalRaised)}
          delta={delta}
          deltaLabel="last 7 days vs prior"
          icon={<Wallet />}
        />
        <MetricCard className="lg:col-span-4" label="Supporters" value={formatNumber(supporters)} icon={<Users />}>
          <span className="text-xs text-muted-foreground">across {live.length} live</span>
        </MetricCard>
        <MetricCard
          className="lg:col-span-4"
          tone="lime"
          label="You've contributed"
          value={formatMoney(given)}
          icon={<HandCoins />}
        >
          <span className="text-xs opacity-70">{backedCount} Raises backed · USD only</span>
        </MetricCard>

        {/* Dotted chart */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Contributions received</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">Daily totals, last 30 days · live Raises</p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium tabular">
              {formatMoney(series.reduce((a, p) => a + p.amount, 0))}
            </span>
          </CardHeader>
          <CardContent>
            {series.some((p) => p.amount > 0) ? (
              <>
                <DotChart
                  data={series.map((p) => ({ label: formatDate(p.date, "d MMM"), value: p.amount }))}
                  rows={10}
                  highlightLast={7}
                  label="Daily contributions received, last 30 days"
                  formatValue={(n) => formatMoney(n)}
                />
                <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
                  <span>{formatDate(series[0].date, "d MMM")}</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-lime" /> Last 7 days
                  </span>
                  <span>Today</span>
                </div>
              </>
            ) : (
              <EmptyState
                className="border-0 py-8"
                title="No contributions yet"
                description="Share your Raise to get your first supporters."
              />
            )}
          </CardContent>
        </Card>

        {/* Saved */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Saved Raises</CardTitle>
            <Link href="/saved" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-1">
            {saved.length ? (
              saved.slice(0, 4).map((r) => <CompactRaiseCard key={r.id} raise={r} />)
            ) : (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <Bookmark className="mx-auto mb-2 size-5" />
                Tap the heart on any Raise to save it.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Opportunities pipeline (WDP §4.3) */}
        <Card className="lg:col-span-12">
          <CardHeader>
            <CardTitle>Opportunities</CardTitle>
            <Link href="/applications" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              My applications
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: "Saved", n: savedOpportunities, href: "/saved?tab=opportunities" },
                {
                  label: "Applied",
                  n: applied.filter((a) => a.status === "submitted" || a.status === "under_review").length,
                  href: "/applications",
                },
                {
                  label: "Shortlisted",
                  n: applied.filter((a) => a.status === "shortlisted").length,
                  href: "/applications?stage=shortlisted",
                },
                {
                  label: "Accepted",
                  n: applied.filter((a) => a.status === "accepted").length,
                  href: "/applications?stage=accepted",
                },
                {
                  label: "Completed",
                  n: applied.filter((a) => a.status === "completed").length,
                  href: "/applications?stage=completed",
                },
              ].map((x) => (
                <li key={x.label}>
                  <Link href={x.href} className="block rounded-2xl border p-4 transition-colors hover:bg-secondary">
                    <span className="block text-2xl font-semibold tabular">{x.n}</span>
                    <span className="text-xs text-muted-foreground">{x.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/opportunities"
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline"
            >
              Browse grants, sponsorships & programmes <ArrowRight className="size-3.5" />
            </Link>
          </CardContent>
        </Card>

        {/* My Raises status */}
        <Card className="lg:col-span-12">
          <CardHeader>
            <CardTitle>My Raises</CardTitle>
            <Link href="/my-raises" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {myRaises.map((r) => (
              <Link
                key={r.id}
                href={r.status === "draft" ? "/create-raise" : `/my-raises/${r.id}`}
                className="rounded-2xl border p-4 transition-colors hover:bg-secondary"
              >
                <RaiseStatusBadge status={r.status} />
                <p className="mt-3 line-clamp-2 text-sm font-medium">{r.title}</p>
                <p className="mt-2 text-xs text-muted-foreground tabular">
                  {formatMoney(r.raised, r.currency)} of {formatMoney(r.goal, r.currency)}
                </p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {recommended.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-xl font-semibold">Recommended for you</h2>
            <Link href="/raises" className="text-sm font-medium hover:underline">
              Explore
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((r) => (
              <RaiseCard key={r.id} raise={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
