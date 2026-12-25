"use client";
import { Info } from "lucide-react";
import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";
import { PageHeader } from "@/components/shared/headers";
import { MetricCard } from "@/components/shared/metric-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrgData } from "@/features/workspace/use-org-data";
import { opportunityValue } from "@/features/opportunities/format";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { formatMoney, formatNumber } from "@/lib/formatters";
import type { ApplicationStatus, CurrencyCode } from "@/types";

const funnel: { label: string; match: ApplicationStatus[] }[] = [
  {
    label: "Received",
    match: ["submitted", "under_review", "shortlisted", "accepted", "rejected", "completed", "withdrawn"],
  },
  { label: "Reviewed", match: ["under_review", "shortlisted", "accepted", "rejected", "completed"] },
  { label: "Shortlisted", match: ["shortlisted", "accepted", "completed"] },
  { label: "Accepted", match: ["accepted", "completed"] },
];

/**
 * Contributions & funding + analytics (WDP §4.3). Commitments are derived from accepted
 * applications × the stated maximum award — an upper bound, labelled as such.
 */
export default function WorkspaceFunding() {
  const { hydrated, org, opps, apps } = useOrgData();
  if (!hydrated || !org) return <Skeleton className="h-96 w-full rounded-3xl" />;

  const rows = opps
    .filter((o) => o.amount || o.budget)
    .map((o) => {
      const accepted = apps.filter(
        (a) => a.opportunityId === o.id && (a.status === "accepted" || a.status === "completed"),
      ).length;
      const currency = (o.amount?.currency ?? "USD") as CurrencyCode;
      const committed = o.budget ? o.budget.committed : accepted * (o.amount?.max ?? 0);
      return { o, accepted, currency, committed };
    });
  const byCurrency = rows.reduce<Record<string, number>>(
    (acc, r) => ({ ...acc, [r.currency]: (acc[r.currency] ?? 0) + r.committed }),
    {},
  );
  const committedLabel =
    Object.entries(byCurrency)
      .filter(([, v]) => v > 0)
      .map(([c, v]) => formatMoney(v, c as CurrencyCode))
      .join(" + ") || formatMoney(0, "USD");
  const max = Math.max(1, ...funnel.map((f) => apps.filter((a) => f.match.includes(a.status)).length));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Funding & analytics"
        description="Commitments from your grants and sponsorships, and how applications move through review."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Committed (upper bound)" value={committedLabel} tone="lime" />
        <MetricCard label="Funded opportunities" value={String(rows.length)} />
        <MetricCard label="Applications in queue" value={formatNumber(apps.length)} />
      </div>

      <section className="overflow-hidden rounded-3xl border bg-card">
        <h2 className="border-b px-5 py-4 font-sans text-base font-semibold tracking-normal">Awards by opportunity</h2>
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">No opportunities with a stated amount yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Opportunity
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Award
                  </th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">
                    Accepted
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">
                    Committed
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map(({ o, accepted, currency, committed }) => (
                  <tr key={o.id}>
                    <td className="px-5 py-3">
                      <span className="block font-medium">{o.title}</span>
                      <span className="text-xs text-muted-foreground">{opportunityTypeLabels[o.type]}</span>
                    </td>
                    <td className="px-3 py-3 tabular">{opportunityValue(o)}</td>
                    <td className="px-3 py-3 text-right tabular">{o.budget ? "—" : accepted}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular">{formatMoney(committed, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-3xl border bg-card p-5">
        <h2 className="font-sans text-base font-semibold tracking-normal">Review funnel (demo queue)</h2>
        <ul className="mt-4 space-y-3">
          {funnel.map((f) => {
            const n = apps.filter((a) => f.match.includes(a.status)).length;
            return (
              <li key={f.label} className="grid grid-cols-[100px_1fr_40px] items-center gap-3 text-sm">
                <span className="text-muted-foreground">{f.label}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <span className="block h-full rounded-full bg-chart-2" style={{ width: `${(n / max) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular">{n}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Award payments to recipients happen outside Commonplace in this phase. Commitments are calculated, not
        transacted. Raise contributions are separate{" "}
        {COMMONPLACE_FULFILMENT
          ? "and are fulfilled by Commonplace's vendor process."
          : "and are paid out to the creator, who posts proof of purchase."}
      </p>
    </div>
  );
}
