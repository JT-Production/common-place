"use client";
import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, Flag, HandCoins, Users, Scale, Rocket } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricCard } from "@/components/shared/metric-card";
import { DotChart } from "@/components/shared/dot-chart";
import { StatusPill, RaiseStatusBadge } from "@/components/shared/status-badge";
import { DemoBanner } from "@/components/shared/demo-banner";
import { Button } from "@/components/ui/button";
import { raises } from "@/mocks/raises";
import { users } from "@/mocks/users";
import { reports, disputes } from "@/mocks/admin";
import { combinedSeries } from "@/mocks/analytics";
import { getCreator } from "@/mocks/creators";
import { useAdmin } from "@/stores/admin-store";
import { formatDate, formatMoney, formatNumber, relative, TODAY } from "@/lib/formatters";

export function AdminOverview() {
  const { overrides, log } = useAdmin();
  const usdLive = raises.filter((r) => r.currency === "USD" && (r.status === "active" || r.status === "completed"));
  const gmv = usdLive.reduce((a, r) => a + r.raised, 0);
  const contributors = raises.reduce((a, r) => a + r.contributors, 0);
  const pending = raises.filter((r) => (overrides[r.id] ?? r.status) === "pending");
  const openReports = reports.filter(
    (r) => (overrides[r.id] ?? r.status) === "open" || (overrides[r.id] ?? r.status) === "investigating",
  );
  const series = combinedSeries(
    raises.map((r) => r.id),
    30,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Platform overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Snapshot {formatDate(TODAY, "d MMM, HH:mm")} · demo data</p>
        </div>
        <Button asChild variant="lime">
          <Link href="/admin/raises">
            <ClipboardCheck /> Review queue ({pending.length})
          </Link>
        </Button>
      </div>
      <DemoBanner>
        Admin role is simulated in the browser. Production must enforce roles server-side (Supabase RLS + server
        actions).
      </DemoBanner>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Raised · USD Raises"
          value={formatMoney(gmv, "USD", { compact: true })}
          icon={<HandCoins />}
        />
        <MetricCard label="Contributions" value={formatNumber(contributors)} icon={<Users />} />
        <MetricCard
          label="Live Raises"
          value={String(raises.filter((r) => r.status === "active").length)}
          icon={<Rocket />}
        />
        <MetricCard
          tone={openReports.length ? "lime" : "default"}
          label="Open reports"
          value={String(openReports.length)}
          icon={<Flag />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Daily contribution volume</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                All currencies summed nominally · last 30 days (demo)
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <DotChart
              data={series.map((p) => ({ label: formatDate(p.date, "d MMM"), value: p.amount }))}
              rows={10}
              color="var(--chart-3)"
              highlightLast={1}
              label="Daily contribution volume"
              formatValue={(n) => formatNumber(n)}
            />
            <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
              <span>{formatDate(series[0].date, "d MMM")}</span>
              <span>Today</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { l: "Raises awaiting review", n: pending.length, href: "/admin/raises", I: ClipboardCheck },
              { l: "Open reports", n: openReports.length, href: "/admin/reports", I: Flag },
              {
                l: "Disputes under review",
                n: disputes.filter((d) => d.status === "under_review").length,
                href: "/admin/disputes",
                I: Scale,
              },
              {
                l: "Pending verifications",
                n: users.filter((u) => u.verification === "pending").length,
                href: "/admin/verification",
                I: Users,
              },
            ].map(({ l, n, href, I }) => (
              <Link key={l} href={href} className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-secondary">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary">
                  <I className="size-4" />
                </span>
                <span className="flex-1 text-sm">{l}</span>
                <span className="rounded-full bg-secondary px-2 text-sm font-semibold tabular">{n}</span>
                <ArrowUpRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Review queue</CardTitle>
            <Link href="/admin/raises" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Open
            </Link>
          </CardHeader>
          <CardContent className="divide-y">
            {pending.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Queue is clear.</p>}
            {pending.map((r) => (
              <Link key={r.id} href={`/admin/raises/${r.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {getCreator(r.creatorId)?.name} · submitted {relative(r.createdAt)}
                  </span>
                </span>
                <RaiseStatusBadge status="pending" />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent admin activity</CardTitle>
            <Link href="/admin/audit-log" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Audit log
            </Link>
          </CardHeader>
          <CardContent className="divide-y">
            {log.slice(0, 5).map((l) => (
              <div key={l.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{l.actor}</span>{" "}
                  <span className="text-muted-foreground">{l.action.toLowerCase()}</span>{" "}
                  <span className="truncate">{l.target}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{relative(l.date)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Open reports</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {openReports.map((r) => (
            <Link key={r.id} href="/admin/reports" className="flex items-center gap-3 py-3">
              <StatusPill value={r.priority} />
              <span className="min-w-0 flex-1 truncate text-sm">
                <span className="font-medium">{r.reason}</span>{" "}
                <span className="text-muted-foreground">· {r.targetLabel}</span>
              </span>
              <StatusPill value={overrides[r.id] ?? r.status} />
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
