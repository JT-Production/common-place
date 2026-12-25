import Link from "next/link";
import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";
import { Check, Info } from "lucide-react";
import { Container } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { DemoBanner } from "@/components/shared/demo-banner";
import { feeConfig, calculateFees } from "@/config/fees";
import { formatMoney } from "@/lib/formatters";

export const metadata = { title: "Pricing & fees" };

export default function PricingPage() {
  const ex = calculateFees(50, false);
  const exCovered = calculateFees(50, true);
  return (
    <>
      <section className="bg-hero">
        <Container className="max-w-3xl pt-16 pb-12 text-center">
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Pricing</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-6xl">
            Free to start.
            <br />
            Clear about costs.
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
            Creating an account, building a profile and publishing a Raise costs nothing.
          </p>
        </Container>
      </section>
      <Container className="max-w-5xl pt-10">
        <DemoBanner className="mx-auto mb-8 max-w-3xl">
          The final fee policy hasn&apos;t been decided. Figures below come from a single configurable file and are
          illustrative only.
        </DemoBanner>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[28px] border bg-card p-7">
            <h2 className="font-sans text-base font-semibold tracking-normal">For creators</h2>
            <p className="mt-4 font-display text-5xl font-semibold tabular">{formatMoney(0)}</p>
            <p className="mt-1 text-sm text-muted-foreground">to create and publish</p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {["Unlimited drafts", "Public Raise page & link", "Updates to supporters", "Analytics dashboard"].map(
                (x) => (
                  <li key={x} className="flex gap-2">
                    <Check className="size-4 text-success" />
                    {x}
                  </li>
                ),
              )}
            </ul>
            <Button asChild variant="lime" className="mt-7 w-full">
              <Link href="/create-raise">Start a Raise</Link>
            </Button>
          </div>
          <div className="rounded-[28px] border bg-card p-7">
            <h2 className="font-sans text-base font-semibold tracking-normal">Platform fee</h2>
            <p className="mt-4 font-display text-5xl font-semibold tabular">
              {(feeConfig.platformFeeRate * 100).toFixed(0)}%
            </p>
            <p className="mt-1 text-sm text-muted-foreground">current demo setting</p>
            <p className="mt-6 text-sm text-muted-foreground">
              The PRD lists transparent fees on eligible transactions as a possible future model. Whether it applies,
              and who pays, is still open.
            </p>
          </div>
          <div className="rounded-[28px] border bg-card p-7">
            <h2 className="font-sans text-base font-semibold tracking-normal">Payment processing</h2>
            <p className="mt-4 font-display text-5xl font-semibold tabular">
              {(feeConfig.processingRate * 100).toFixed(1)}%
              <span className="text-2xl"> + {formatMoney(feeConfig.processingFixed, "USD", { cents: true })}</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">illustrative card estimate</p>
            <p className="mt-6 text-sm text-muted-foreground">
              Charged by payment providers, not Commonplace. Rates vary by country and method.
            </p>
          </div>
        </div>
        <div className="mt-6 rounded-[28px] bg-secondary p-7">
          <h2 className="font-sans text-base font-semibold tracking-normal">
            Example: a {formatMoney(50)} contribution
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              { t: "Creator absorbs processing", f: ex },
              { t: "Supporter covers processing", f: exCovered },
            ].map(({ t, f }) => (
              <dl key={t} className="space-y-2 rounded-2xl bg-card p-5 text-sm tabular">
                <p className="mb-3 font-medium">{t}</p>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Supporter pays</dt>
                  <dd className="font-semibold">{formatMoney(f.total, "USD", { cents: true })}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Processing</dt>
                  <dd>{formatMoney(f.processing, "USD", { cents: true })}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Platform fee</dt>
                  <dd>{formatMoney(f.platform, "USD", { cents: true })}</dd>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <dt className="text-muted-foreground">
                    {COMMONPLACE_FULFILMENT ? "Goes to fulfilment" : "Paid out to creator"}
                  </dt>
                  <dd className="font-semibold">{formatMoney(f.creatorReceives, "USD", { cents: true })}</dd>
                </div>
              </dl>
            ))}
          </div>
          <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
            <Info className="size-3.5 shrink-0" /> Optional paid visibility boosts may be offered later and would always
            be labelled as promoted.
          </p>
        </div>
      </Container>
    </>
  );
}
