"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronLeft, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrgData } from "./use-org-data";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { categories } from "@/mocks/categories";
import { unsplash } from "@/mocks/media";
import { TODAY } from "@/lib/formatters";
import type { CurrencyCode, Opportunity, OpportunityType } from "@/types";

const lines = (s: string) =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const schema = z
  .object({
    type: z.enum(Object.keys(opportunityTypeLabels) as [OpportunityType, ...OpportunityType[]]),
    title: z.string().trim().min(6, "At least 6 characters").max(90),
    summary: z.string().trim().min(20, "At least 20 characters").max(160),
    description: z.string().trim().min(40, "At least 40 characters"),
    amountMin: z.string().optional(),
    amountMax: z.string().optional(),
    currency: z.enum(["USD", "EUR", "GBP", "NGN", "KES", "GHS"]),
    compensation: z.string().trim().optional(),
    location: z.string().trim().min(2, "Where is it based?"),
    remote: z.boolean(),
    eligibility: z.string().refine((s) => lines(s).length > 0, "Add at least one eligibility rule"),
    documents: z.string(),
    instructions: z.string().trim().min(10, "Tell applicants how to apply"),
    criteria: z.string().refine((s) => lines(s).length > 0, "Add at least one selection criterion"),
    category: z.string().min(1, "Pick a category"),
    opensAt: z.string().min(1, "Required"),
    closesAt: z.string().min(1, "Required"),
    applyOnPlatform: z.boolean(),
    externalUrl: z.string().optional(),
  })
  .refine((v) => new Date(v.closesAt) > new Date(v.opensAt), {
    path: ["closesAt"],
    message: "Must be after the open date",
  })
  .refine((v) => v.applyOnPlatform || /^https?:\/\//.test(v.externalUrl ?? ""), {
    path: ["externalUrl"],
    message: "Enter the full application URL",
  })
  .refine((v) => !v.amountMin || !v.amountMax || Number(v.amountMin) <= Number(v.amountMax), {
    path: ["amountMin"],
    message: "Minimum can't exceed maximum",
  });
type Values = z.infer<typeof schema>;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Create a grant / sponsorship / programme (WDP §4.4). Saved locally (simulated). */
export function NewOpportunityForm() {
  const { hydrated, org, store } = useOrgData();
  const router = useRouter();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: "grant",
      currency: "USD",
      remote: true,
      applyOnPlatform: true,
      opensAt: iso(TODAY),
      closesAt: iso(new Date(+TODAY + 30 * 864e5)),
      category: "",
      eligibility: "",
      documents: "",
      criteria: "",
    },
  });
  if (!hydrated || !org) return <Skeleton className="h-96 w-full rounded-3xl" />;
  const applyOnPlatform = watch("applyOnPlatform");

  const save = (publish: boolean) =>
    handleSubmit(async (v) => {
      await new Promise((r) => setTimeout(r, 500));
      const id = `lop-${Date.now().toString(36)}`;
      const max = Number(v.amountMax);
      const opp: Opportunity = {
        id,
        slug: id,
        orgId: org.id,
        type: v.type,
        title: v.title,
        summary: v.summary,
        description: lines(v.description),
        amount:
          max > 0 ? { min: Number(v.amountMin) || undefined, max, currency: v.currency as CurrencyCode } : undefined,
        compensation: v.compensation || undefined,
        location: v.location,
        remote: v.remote,
        eligibility: lines(v.eligibility),
        requiredDocuments: lines(v.documents),
        instructions: v.instructions,
        selectionCriteria: lines(v.criteria),
        categorySlugs: [v.category],
        opensAt: v.opensAt,
        closesAt: v.closesAt,
        status: publish && org.canPublish ? "open" : "draft",
        applicants: 0,
        applyOnPlatform: v.applyOnPlatform,
        externalUrl: v.applyOnPlatform ? undefined : v.externalUrl,
        image: unsplash("1522202176988-66273c2fd55f"),
      };
      store.addOpportunity(opp);
      toast.success(opp.status === "open" ? "Opportunity published (simulated)" : "Draft saved", {
        description: "Stored in this browser only.",
      });
      router.push("/workspace/opportunities");
    })();

  const err = (k: keyof Values) => errors[k]?.message as string | undefined;

  return (
    <form noValidate onSubmit={(e) => e.preventDefault()} className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/workspace/opportunities"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Opportunities
      </Link>
      <PageHeader
        title="New opportunity"
        description={`Posting as ${org.name}. Applicants apply on Commonplace unless you link elsewhere.`}
      />
      {!org.canPublish && (
        <p className="flex items-start gap-2 rounded-2xl bg-warning-soft p-4 text-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" /> Your organisation isn&apos;t verified yet, so you can save
          drafts but not publish.
        </p>
      )}

      <Section title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="type" label="Type">
            <select
              id="type"
              {...register("type")}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {Object.entries(opportunityTypeLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="category" label="Category" error={err("category")}>
            <select
              id="category"
              {...register("category")}
              aria-invalid={!!errors.category}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="title" label="Title" error={err("title")} className="sm:col-span-2">
            <Input id="title" aria-invalid={!!errors.title} {...register("title")} />
          </FormField>
          <FormField id="summary" label="One-line summary" error={err("summary")} className="sm:col-span-2">
            <Input id="summary" aria-invalid={!!errors.summary} {...register("summary")} />
          </FormField>
          <FormField
            id="description"
            label="Description"
            hint="Each line becomes a paragraph."
            error={err("description")}
            className="sm:col-span-2"
          >
            <Textarea
              id="description"
              className="min-h-32"
              aria-invalid={!!errors.description}
              {...register("description")}
            />
          </FormField>
        </div>
      </Section>

      <Section title="Award">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="amountMin" label="Minimum" optional error={err("amountMin")}>
            <Input id="amountMin" type="number" min={0} inputMode="numeric" {...register("amountMin")} />
          </FormField>
          <FormField id="amountMax" label="Maximum" optional>
            <Input id="amountMax" type="number" min={0} inputMode="numeric" {...register("amountMax")} />
          </FormField>
          <FormField id="currency" label="Currency">
            <select
              id="currency"
              {...register("currency")}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {["USD", "EUR", "GBP", "NGN", "KES", "GHS"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </FormField>
          <FormField
            id="compensation"
            label="Or describe compensation"
            optional
            hint="e.g. Gear package, stipend, in-kind support"
            className="sm:col-span-3"
          >
            <Input id="compensation" {...register("compensation")} />
          </FormField>
        </div>
      </Section>

      <Section title="Who can apply">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="location" label="Location" error={err("location")}>
            <Input
              id="location"
              placeholder="e.g. Nigeria, or Worldwide"
              aria-invalid={!!errors.location}
              {...register("location")}
            />
          </FormField>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" {...register("remote")} className="size-4 accent-[var(--foreground)]" /> Remote
            applicants welcome
          </label>
          <FormField
            id="eligibility"
            label="Eligibility"
            hint="One rule per line."
            error={err("eligibility")}
            className="sm:col-span-2"
          >
            <Textarea id="eligibility" aria-invalid={!!errors.eligibility} {...register("eligibility")} />
          </FormField>
          <FormField id="criteria" label="Selection criteria" hint="One per line." error={err("criteria")}>
            <Textarea id="criteria" aria-invalid={!!errors.criteria} {...register("criteria")} />
          </FormField>
          <FormField id="documents" label="Required documents" optional hint="One per line.">
            <Textarea id="documents" {...register("documents")} />
          </FormField>
        </div>
      </Section>

      <Section title="Dates & applying">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="opensAt" label="Opens" error={err("opensAt")}>
            <Input id="opensAt" type="date" {...register("opensAt")} />
          </FormField>
          <FormField id="closesAt" label="Closes" error={err("closesAt")}>
            <Input id="closesAt" type="date" aria-invalid={!!errors.closesAt} {...register("closesAt")} />
          </FormField>
          <FormField
            id="instructions"
            label="Application instructions"
            error={err("instructions")}
            className="sm:col-span-2"
          >
            <Textarea id="instructions" aria-invalid={!!errors.instructions} {...register("instructions")} />
          </FormField>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" {...register("applyOnPlatform")} className="size-4 accent-[var(--foreground)]" />{" "}
            Accept applications on Commonplace (recommended — you get the review queue)
          </label>
          {!applyOnPlatform && (
            <FormField
              id="externalUrl"
              label="External application URL"
              error={err("externalUrl")}
              className="sm:col-span-2"
            >
              <Input
                id="externalUrl"
                placeholder="https://"
                aria-invalid={!!errors.externalUrl}
                {...register("externalUrl")}
              />
            </FormField>
          )}
        </div>
      </Section>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => save(false)}>
          Save draft
        </Button>
        <Button type="button" variant="lime" disabled={isSubmitting || !org.canPublish} onClick={() => save(true)}>
          {isSubmitting && <Loader2 className="animate-spin" />} Publish
        </Button>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border bg-card p-5 sm:p-7">
      <h2 className="mb-4 font-sans text-base font-semibold tracking-normal">{title}</h2>
      {children}
    </section>
  );
}
