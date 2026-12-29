import { PageHeader } from "@/components/shared/headers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricCard } from "@/components/shared/metric-card";
import { DotChart } from "@/components/shared/dot-chart";
import { raises } from "@/mocks/raises";
import { users } from "@/mocks/users";
import { categories } from "@/mocks/categories";
import { formatNumber, percent } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { LiveAnalytics } from "@/features/admin/admin-live";

export const metadata = { title: "Analytics" };

export default function AdminAnalyticsPage() {
  if (BACKEND) return <LiveAnalytics />;
  const pub = raises.filter((r) => r.status === "active" || r.status === "completed" || r.status === "unsuccessful");
  const ended = raises.filter((r) => r.status === "completed" || r.status === "unsuccessful");
  const successRate = ended.length
    ? Math.round((ended.filter((r) => r.status === "completed").length / ended.length) * 100)
    : 0;
  const byCat = categories
    .map((c) => ({
      label: c.name,
      value: raises.filter((r) => r.categorySlug === c.slug).reduce((a, r) => a + r.contributors, 0),
    }))
    .sort((a, b) => b.value - a.value);
  const max = Math.max(...byCat.map((b) => b.value));
  const byCountry = Object.entries(
    users.reduce<Record<string, number>>((a, u) => ({ ...a, [u.country]: (a[u.country] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const avgFunded = Math.round(pub.reduce((a, r) => a + percent(r.raised, r.goal), 0) / pub.length);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform analytics"
        description="Calculated from demo data. Cross-currency totals are avoided; counts and percentages only."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Members" value={String(users.length)} />
        <MetricCard label="Public Raises" value={String(pub.length)} />
        <MetricCard label="Success rate (ended)" value={`${successRate}%`} />
        <MetricCard label="Avg. % funded" value={`${avgFunded}%`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contributions by category</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {byCat.map((b) => (
                <li key={b.label} className="grid grid-cols-[140px_1fr_60px] items-center gap-3 text-sm">
                  <span className="truncate text-muted-foreground">{b.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-secondary">
                    <span
                      className="block h-full rounded-full bg-chart-2"
                      style={{ width: `${(b.value / max) * 100}%` }}
                    />
                  </span>
                  <span className="text-right font-medium tabular">{formatNumber(b.value)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Funding progress per Raise</CardTitle>
          </CardHeader>
          <CardContent>
            <DotChart
              data={pub.map((r) => ({ label: r.title, value: Math.min(100, percent(r.raised, r.goal)) }))}
              rows={10}
              color="var(--chart-1)"
              label="Percent funded for each public Raise"
              formatValue={(n) => `${n}%`}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Each column is one Raise; height = % funded (capped at 100%).
            </p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Members by country</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {byCountry.map(([c, n]) => (
              <span key={c} className="rounded-full bg-secondary px-3 py-1.5 text-sm">
                {c} <span className="font-semibold tabular">{n}</span>
              </span>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
