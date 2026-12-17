"use client";
import Link from "next/link";
import { HandCoins, Receipt } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { DataTable } from "@/components/shared/data-table";
import { ContributionStatusBadge } from "@/components/shared/status-badge";
import { MetricCard } from "@/components/shared/metric-card";
import { SmartImage } from "@/components/shared/smart-image";
import { Button } from "@/components/ui/button";
import { useMyData } from "@/features/dashboard/use-my-data";
import { formatDate, formatMoney } from "@/lib/formatters";

export default function ContributionsPage() {
  const { contributions } = useMyData();
  const ok = contributions.filter((c) => c.status === "succeeded");
  const byCurrency = ok.reduce<Record<string, number>>(
    (a, c) => ({ ...a, [c.currency]: (a[c.currency] ?? 0) + c.amount }),
    {},
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="My contributions"
        description="Everything you've backed. Receipts are available for each contribution."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {Object.entries(byCurrency).map(([cur, total], i) => (
          <MetricCard
            key={cur}
            tone={i === 0 ? "lime" : "default"}
            label={`Total contributed · ${cur}`}
            value={formatMoney(total, cur as never)}
            icon={<HandCoins />}
          />
        ))}
        <MetricCard label="Raises backed" value={String(new Set(ok.map((c) => c.raiseId)).size)} icon={<Receipt />} />
      </div>
      <DataTable
        rows={contributions}
        searchKeys={(r) => r.raise.title}
        filters={{
          label: "Status",
          options: [
            { label: "Succeeded", value: "succeeded" },
            { label: "Pending", value: "pending" },
            { label: "Failed", value: "failed" },
          ],
          get: (r) => r.status,
        }}
        empty="You haven't contributed yet"
        mobileTitle={(r) => (
          <Link href={`/contributions/${r.id}`} className="font-medium">
            {r.raise.title}
          </Link>
        )}
        columns={[
          {
            key: "raise",
            header: "Raise",
            hideOnMobile: true,
            cell: (r) => (
              <Link href={`/raises/${r.raise.slug}`} className="flex items-center gap-3 hover:underline">
                <span className="relative size-10 shrink-0 overflow-hidden rounded-lg">
                  <SmartImage src={r.raise.image} alt="" fill sizes="40px" />
                </span>
                <span className="line-clamp-1 font-medium">{r.raise.title}</span>
              </Link>
            ),
          },
          {
            key: "amount",
            header: "Amount",
            cell: (r) => (
              <span className="font-semibold tabular">{formatMoney(r.amount, r.currency, { cents: true })}</span>
            ),
            sortValue: (r) => r.amount,
          },
          {
            key: "date",
            header: "Date",
            cell: (r) => <span className="text-muted-foreground">{formatDate(r.date)}</span>,
            sortValue: (r) => r.date,
          },
          { key: "status", header: "Status", cell: (r) => <ContributionStatusBadge status={r.status} /> },
          {
            key: "privacy",
            header: "Visibility",
            cell: (r) => <span className="text-muted-foreground">{r.anonymous ? "Anonymous" : "Public"}</span>,
          },
          {
            key: "receipt",
            header: "",
            cell: (r) => (
              <Button asChild variant="ghost" size="sm">
                <Link href={`/contributions/${r.id}`}>Receipt</Link>
              </Button>
            ),
          },
        ]}
      />
    </div>
  );
}
