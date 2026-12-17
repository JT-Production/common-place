"use client";
import { use } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/shared/logo";
import { ContributionStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { useMyData } from "@/features/dashboard/use-my-data";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatDate, formatMoney } from "@/lib/formatters";

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const hydrated = useHydrated();
  const { contributions } = useMyData();
  const c = contributions.find((x) => x.id === id);
  if (!hydrated) return null;
  if (!c)
    return (
      <EmptyState
        title="Receipt not found"
        description="It may belong to another account or was cleared from this browser."
        action={
          <Button asChild>
            <Link href="/contributions">All contributions</Link>
          </Button>
        }
      />
    );
  const money = (n: number) => formatMoney(n, c.currency, { cents: true });
  return (
    <div className="mx-auto max-w-xl">
      <div className="flex items-center justify-between print:hidden">
        <Link
          href="/contributions"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Contributions
        </Link>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer /> Print
        </Button>
      </div>
      <article className="mt-6 rounded-[28px] border bg-card p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <LogoMark className="size-10" />
          <ContributionStatusBadge status={c.status} />
        </div>
        <p className="mt-8 text-sm text-muted-foreground">Contribution receipt</p>
        <p className="mt-1 font-display text-4xl font-semibold tracking-tight tabular">
          {money(c.amount + (c.fee ?? 0))}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{formatDate(c.date, "d MMMM yyyy, HH:mm")}</p>
        <dl className="mt-8 space-y-3 border-t pt-6 text-sm">
          {[
            [
              "Receipt no.",
              <span key="r" className="font-mono text-xs">
                {c.id.toUpperCase()}
              </span>,
            ],
            [
              "Raise",
              <Link key="l" href={`/raises/${c.raise.slug}`} className="underline">
                {c.raise.title}
              </Link>,
            ],
            ["Contribution", money(c.amount)],
            ["Processing & fees", money(c.fee ?? 0)],
            ["Payment method", { card: "Card", bank_transfer: "Bank transfer", wallet: "Mobile wallet" }[c.method]],
            ["Shown publicly as", c.anonymous ? "Anonymous" : c.contributorName],
          ].map(([k, v]) => (
            <div key={k as string} className="flex justify-between gap-6">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {c.message && <p className="mt-6 rounded-2xl bg-secondary/60 p-4 text-sm">“{c.message}”</p>}
        <p className="mt-8 text-xs text-muted-foreground">
          This is a demo receipt for a simulated transaction. Contributions are not investments and are not
          tax-deductible unless stated by the organiser.
        </p>
      </article>
      <div className="mt-4 flex justify-center print:hidden">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/support/disputes/new?contribution=${c.id}`}>
            <Scale /> Report a problem with this payment
          </Link>
        </Button>
      </div>
    </div>
  );
}
