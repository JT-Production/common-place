"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronLeft, ImagePlus, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { NoResults } from "@/components/shared/states";
import { useInvalidateOrg, useOrgData } from "./use-org-data";
import { OrgPending } from "./org-pending";
import { useSession } from "@/stores/session-store";
import { getSupabase } from "@/lib/supabase/client";
import { createOpportunity, updateOpportunity } from "@/lib/backend/orgs";
import { uploadPostImage } from "@/lib/backend/social";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { categories } from "@/mocks/categories";
import { unsplash } from "@/mocks/media";
import { now } from "@/lib/formatters";
import type { CurrencyCode, Institution, Opportunity, OpportunityType } from "@/types";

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
    description: z.string().trim().min(40, "At least 40 characters").max(8000, "Keep it under 8,000 characters"),
    amountMin: z.string().optional(),
    amountMax: z.string().optional(),
    currency: z.enum(["USD", "EUR", "GBP", "NGN", "KES", "GHS"]),
    compensation: z.string().trim().optional(),
    location: z.string().trim().min(2, "Where is it based?"),
    remote: z.boolean(),
    eligibility: z.string().refine((s) => lines(s).length > 0, "Add at least one eligibility rule"),
    documents: z.string().refine((s) => lines(s).length <= 10, "Up to 10 documents"),
    instructions: z.string().trim().min(10, "Tell applicants how to apply").max(2000, "Keep it under 2,000 characters"),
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

/**
 * Create or edit a grant / sponsorship / programme (WDP §4.4). Real mode saves to Supabase (only verified
 * organisations can publish — enforced in the database); the demo stores it in this browser.
 */
export function NewOpportunityForm() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <OpportunityFormLoader />
    </Suspense>
  );
}

function OpportunityFormLoader() {
  const { hydrated, org, opps, error } = useOrgData();
  const editId = useSearchParams().get("edit");
  if (!hydrated || !org) return <OrgPending error={error} />;
  const editing = editId ? opps.find((o) => o.id === editId) : undefined;
  if (editId && !editing)
    return (
      <NoResults
        title="Opportunity not found"
        action={
          <Button asChild variant="outline">
            <Link href="/workspace/opportunities">Back to opportunities</Link>
          </Button>
        }
      />
    );
  return <OpportunityForm key={editing?.id ?? "new"} org={org} editing={editing} />;
}

function OpportunityForm({ org, editing }: { org: Institution; editing?: Opportunity }) {
  const { store, live } = useOrgData();
  const invalidate = useInvalidateOrg();
  const uid = useSession((s) => s.user?.id);
  const router = useRouter();
  const [cover, setCover] = useState<File | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: editing
      ? {
          type: editing.type,
          title: editing.title,
          summary: editing.summary,
          description: editing.description.join("\n"),
          amountMin: editing.amount?.min != null ? String(editing.amount.min) : "",
          amountMax: editing.amount ? String(editing.amount.max) : "",
          currency: (editing.amount?.currency ?? "USD") as Values["currency"],
          compensation: editing.compensation ?? "",
          location: editing.location,
          remote: editing.remote,
          eligibility: editing.eligibility.join("\n"),
          documents: editing.requiredDocuments.join("\n"),
          instructions: editing.instructions,
          criteria: editing.selectionCriteria.join("\n"),
          category: editing.categorySlugs[0] ?? "",
          opensAt: editing.opensAt,
          closesAt: editing.closesAt,
          applyOnPlatform: editing.applyOnPlatform,
          externalUrl: editing.externalUrl ?? "",
        }
      : {
          type: "grant",
          currency: "USD",
          remote: true,
          applyOnPlatform: true,
          opensAt: iso(now()),
          closesAt: iso(new Date(+now() + 30 * 864e5)),
          category: "",
          eligibility: "",
          documents: "",
          criteria: "",
        },
  });
  const applyOnPlatform = watch("applyOnPlatform");

  const saveLive = async (v: Values, publish: boolean) => {
    const sb = getSupabase();
    if (!sb || !uid) return;
    const max = Number(v.amountMax);
    const min = Number(v.amountMin);
    try {
      const image_url = cover ? await uploadPostImage(sb, uid, cover) : (editing?.image ?? null) || null;
      const input = {
        type: v.type,
        title: v.title,
        summary: v.summary,
        description: lines(v.description).join("\n\n"),
        category_slug: v.category || null,
        location: v.location,
        remote: v.remote,
        amount_min: max > 0 && min > 0 ? min : null,
        amount_max: max > 0 ? max : null,
        currency: v.currency as CurrencyCode,
        compensation: v.compensation?.trim() || null,
        eligibility: lines(v.eligibility),
        required_documents: lines(v.documents),
        selection_criteria: lines(v.criteria),
        instructions: v.instructions,
        opens_at: v.opensAt,
        closes_at: v.closesAt,
        apply_on_platform: v.applyOnPlatform,
        external_url: v.applyOnPlatform ? null : v.externalUrl?.trim() || null,
        image_url: image_url && image_url !== org.cover ? image_url : null,
      };
      const saved = editing
        ? await updateOpportunity(sb, editing.id, publish ? { ...input, status: "open" } : input)
        : await createOpportunity(sb, org.id, { ...input, status: publish ? "open" : "draft" });
      toast.success(
        saved.status === "open" ? (editing?.status === "open" ? "Changes are live" : "Opportunity published") : "Saved",
        saved.status === "open" ? { description: "It's now listed in the Opportunities feed." } : undefined,
      );
      invalidate();
      router.push("/workspace/opportunities");
    } catch (e) {
      toast.error("Couldn't save", { description: (e as Error).message });
    }
  };

  const save = (publish: boolean) =>
    handleSubmit(async (v) => {
      if (live) return saveLive(v, publish);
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
        title={editing ? "Edit opportunity" : "New opportunity"}
        description={`Posting as ${org.name}. Applicants apply on Commonplace unless you link elsewhere.`}
      />
      {!org.canPublish && editing?.status !== "open" && (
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

      {live && (
        <Section title="Cover image">
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed p-4 text-sm hover:bg-secondary">
            <ImagePlus className="size-5 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">
              {cover ? cover.name : editing?.image ? "Replace the current image" : "Optional — JPG, PNG or WebP"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => setCover(e.target.files?.[0] ?? null)}
            />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">Without one, your organisation&apos;s cover is used.</p>
        </Section>
      )}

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
        <Button
          type="button"
          variant={editing && editing.status !== "draft" ? "lime" : "outline"}
          disabled={isSubmitting}
          onClick={() => save(false)}
        >
          {isSubmitting && editing && editing.status !== "draft" && <Loader2 className="animate-spin" />}
          {editing ? "Save changes" : "Save draft"}
        </Button>
        {(!editing || editing.status === "draft") && (
          <Button type="button" variant="lime" disabled={isSubmitting || !org.canPublish} onClick={() => save(true)}>
            {isSubmitting && <Loader2 className="animate-spin" />} {editing ? "Save & publish" : "Publish"}
          </Button>
        )}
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
