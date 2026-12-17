"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronLeft, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { useSession } from "@/stores/session-store";
import { useOpportunities } from "@/stores/opportunity-store";
import { useMyApplications } from "./use-my-applications";
import { getOpportunityBySlug } from "@/mocks/opportunities";
import { getInstitution } from "@/mocks/institutions";
import { profileForUser } from "@/lib/people";
import { formatDate, TODAY } from "@/lib/formatters";

const schema = z.object({
  pitch: z
    .string()
    .trim()
    .min(30, "Tell them a bit more (at least 30 characters)")
    .max(600, "Keep it under 600 characters"),
  why: z.string().trim().min(30, "At least 30 characters").max(1200),
  portfolio: z.union([z.literal(""), z.string().url("Enter a full URL, e.g. https://…")]),
  documents: z.array(z.string()),
  consent: z.literal(true, { message: "Please confirm to continue" }),
});
type Values = z.infer<typeof schema>;

/** Application form (WDP §4.4). Submits locally — documents are simulated. */
export function ApplyForm({ slug }: { slug: string }) {
  const local = useOpportunities((s) => s.localOpportunities.find((x) => x.slug === slug));
  const o = getOpportunityBySlug(slug) ?? local;
  const org = o ? getInstitution(o.orgId) : undefined;
  const user = useSession((s) => s.user);
  const apply = useOpportunities((s) => s.apply);
  const existing = useMyApplications().find((a) => a.opportunityId === o?.id);
  const router = useRouter();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { pitch: "", why: "", portfolio: "", documents: [], consent: undefined as unknown as true },
  });

  if (!user) return null;
  if (!o || !org)
    return <p className="text-sm text-muted-foreground">This opportunity isn&apos;t available in this browser.</p>;
  if (user.accountType === "institution")
    return <p className="text-sm text-muted-foreground">Institution accounts can&apos;t apply to opportunities.</p>;
  if (existing)
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <h1 className="text-2xl font-semibold">You&apos;ve already applied</h1>
        <Button asChild>
          <Link href={`/applications/${existing.id}`}>View your application</Link>
        </Button>
      </div>
    );

  const me = profileForUser(user);
  const docs = watch("documents");

  return (
    <form
      noValidate
      className="mx-auto max-w-3xl space-y-6"
      onSubmit={handleSubmit(async (v) => {
        await new Promise((r) => setTimeout(r, 700));
        const id = `la-${Date.now().toString(36)}`;
        apply({
          id,
          opportunityId: o.id,
          applicantId: user.id,
          applicantName: user.name,
          applicantAvatar: user.avatar,
          applicantCreatorId: user.creatorId,
          status: "submitted",
          submittedAt: TODAY.toISOString(),
          pitch: v.pitch,
          answers: [{ q: "Why you, and why now?", a: v.why }],
          documents: [
            ...v.documents,
            ...(v.portfolio ? [`Portfolio: ${v.portfolio}`] : []),
            `Profile: /u/${me.username}`,
          ],
          timeline: [{ status: "submitted", date: TODAY.toISOString() }],
        });
        toast.success("Application submitted (simulated)", {
          description: `${org.name} will see it in their review queue.`,
        });
        router.push(`/applications/${id}`);
      })}
    >
      <Link
        href={`/opportunities/${o.slug}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> {o.title}
      </Link>
      <PageHeader
        eyebrow={`Apply · ${org.name}`}
        title={o.title}
        description={`Closes ${formatDate(o.closesAt)}. ${o.instructions}`}
      />

      <section className="space-y-4 rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex items-center gap-3 rounded-2xl bg-secondary p-3 text-sm">
          <span className="min-w-0 flex-1">
            Applying as <span className="font-medium">{me.name}</span> — your public profile is shared with {org.name}.
          </span>
          <Link href={`/u/${me.username}`} className="shrink-0 text-xs font-medium underline">
            Preview
          </Link>
        </div>
        <FormField
          id="pitch"
          label="Short pitch"
          hint={`${watch("pitch").length}/600 · One or two sentences.`}
          error={errors.pitch?.message}
        >
          <Textarea id="pitch" className="min-h-20" aria-invalid={!!errors.pitch} {...register("pitch")} />
        </FormField>
        <FormField id="why" label="Why you, and why now?" error={errors.why?.message}>
          <Textarea id="why" className="min-h-36" aria-invalid={!!errors.why} {...register("why")} />
        </FormField>
        <FormField id="portfolio" label="Portfolio or work sample link" optional error={errors.portfolio?.message}>
          <Input id="portfolio" placeholder="https://" aria-invalid={!!errors.portfolio} {...register("portfolio")} />
        </FormField>
        <fieldset>
          <legend className="text-sm font-medium">Required documents</legend>
          <p className="text-xs text-muted-foreground">Uploads are simulated — tick each one you would attach.</p>
          <ul className="mt-2 space-y-2">
            {o.requiredDocuments.map((d) => (
              <li key={d}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm has-[:checked]:border-foreground has-[:checked]:bg-secondary">
                  <input
                    type="checkbox"
                    value={d}
                    {...register("documents")}
                    className="size-4 accent-[var(--foreground)]"
                  />
                  <Paperclip className="size-4 text-muted-foreground" /> {d}
                </label>
              </li>
            ))}
          </ul>
          {docs.length < o.requiredDocuments.length && (
            <p className="mt-2 text-xs text-warning">
              {o.requiredDocuments.length - docs.length} document(s) not attached — you can still submit, but it may
              affect review.
            </p>
          )}
        </fieldset>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            {...register("consent")}
            className="mt-0.5 size-4 accent-[var(--foreground)]"
            aria-invalid={!!errors.consent}
          />
          <span>
            I confirm this information is accurate and I&apos;m eligible. I understand {org.name} decides on
            applications, not Commonplace.
            {errors.consent && (
              <span role="alert" className="block text-xs text-destructive">
                {errors.consent.message}
              </span>
            )}
          </span>
        </label>
      </section>
      <div className="flex justify-end gap-2">
        <Button asChild variant="outline" type="button">
          <Link href={`/opportunities/${o.slug}`}>Cancel</Link>
        </Button>
        <Button type="submit" variant="lime" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />} Submit application
        </Button>
      </div>
    </form>
  );
}
