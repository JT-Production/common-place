"use client";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DemoBanner } from "@/components/shared/demo-banner";
import { feeConfig } from "@/config/fees";
import { RECOMMENDED_DURATION_DAYS } from "@/config/fulfilment";

const flags = [
  { t: "Require review before publishing", d: "New Raises enter the review queue", on: true },
  { t: "Require identity verification to publish", d: "PRD decision pending", on: false },
  { t: "Allow guest contributions", d: "PRD decision pending", on: true },
  { t: "Allow flexible funding", d: "Only with a disclosed partial outcome approved at review", on: true },
  { t: "Require institution verification to publish", d: "Development Proposal §8", on: true },
  { t: "Allow external application links", d: "Opportunities that apply off-platform", on: true },
  { t: "Enable promoted Raises", d: "Must be clearly labelled", on: false },
];

export default function AdminSettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Platform settings" description="Configurable policies for unresolved product decisions." />
      <DemoBanner>
        Settings are UI-only here. In production they would live in a server-side config table, editable by admins only.
      </DemoBanner>
      <section className="rounded-3xl border bg-card p-6">
        <h2 className="font-sans text-base font-semibold tracking-normal">Policies</h2>
        <div className="mt-3 divide-y">
          {flags.map((f) => (
            <label key={f.t} className="flex cursor-pointer items-center justify-between gap-4 py-3">
              <span>
                <span className="block text-sm font-medium">{f.t}</span>
                <span className="text-xs text-muted-foreground">{f.d}</span>
              </span>
              <Switch
                defaultChecked={f.on}
                onCheckedChange={() => toast("Policy updated (simulated) · logged")}
                aria-label={f.t}
              />
            </label>
          ))}
        </div>
      </section>
      <section className="rounded-3xl border bg-card p-6">
        <h2 className="font-sans text-base font-semibold tracking-normal">Raise defaults</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Recommended duration (days)</span>
            <Input defaultValue={RECOMMENDED_DURATION_DAYS} type="number" className="tabular" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Maximum extension (days)</span>
            <Input defaultValue={14} type="number" className="tabular" />
          </label>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Refund processing time is undecided (see docs/decisions.md) and isn&apos;t shown to users.
        </p>
      </section>
      <section className="rounded-3xl border bg-card p-6">
        <h2 className="font-sans text-base font-semibold tracking-normal">Fees</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Read from <code className="rounded bg-secondary px-1">src/config/fees.ts</code>.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Platform fee %</span>
            <Input defaultValue={feeConfig.platformFeeRate * 100} type="number" className="tabular" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Processing %</span>
            <Input defaultValue={feeConfig.processingRate * 100} type="number" className="tabular" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Processing fixed</span>
            <Input defaultValue={feeConfig.processingFixed} type="number" className="tabular" />
          </label>
        </div>
        <Button className="mt-5" onClick={() => toast("Saved (simulated) — edit config/fees.ts to change the demo")}>
          Save
        </Button>
      </section>
    </div>
  );
}
