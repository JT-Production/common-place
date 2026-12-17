import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/headers";
import { ContributionStatusBadge } from "@/components/shared/status-badge";
import { platformTransactions } from "@/mocks/contributions";
import { calculateFees } from "@/config/fees";
import { formatDate, formatMoney } from "@/lib/formatters";

export const metadata = { title: "Transaction" };

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = platformTransactions().find((x) => x.id === id);
  if (!t) notFound();
  const fees = calculateFees(t.amount, false);
  const m = (n: number) => formatMoney(n, t.currency, { cents: true });
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/admin/transactions"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Transactions
      </Link>
      <PageHeader
        title={m(t.amount)}
        description={`${t.id.toUpperCase()} · ${formatDate(t.date, "d MMM yyyy, HH:mm")}`}
        actions={<ContributionStatusBadge status={t.status} />}
      />
      <Card className="p-6">
        <dl className="space-y-3 text-sm">
          {[
            ["Raise", t.raiseTitle],
            ["Contributor", t.contributorName],
            ["Public visibility", t.anonymous ? "Anonymous" : "Public"],
            ["Method", t.method.replace("_", " ")],
            ["Gross", m(t.amount)],
            ["Est. processing", m(fees.processing)],
            ["Platform fee", m(fees.platform)],
            ["Est. net to creator", m(fees.creatorReceives)],
            ["Provider reference", "— (simulated, no provider)"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium capitalize">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
