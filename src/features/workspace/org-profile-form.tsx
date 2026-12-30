"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Clock, ExternalLink, ImagePlus, Loader2, ShieldAlert, ShieldCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { FormField } from "@/components/shared/form-field";
import { SmartImage } from "@/components/shared/smart-image";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { orgKindLabels } from "@/mocks/institutions";
import { getSupabase } from "@/lib/supabase/client";
import { emailMatchesWebsite, submitOrgVerification, updateOrg, type DbInstitution } from "@/lib/backend/orgs";
import { uploadPostImage } from "@/lib/backend/social";
import { useSession } from "@/stores/session-store";
import { formatDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useInvalidateOrg } from "./use-org-data";
import type { OrgKind } from "@/types";

const optionalUrl = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .max(200)
    .regex(/^https?:\/\/[^\s]+\.[^\s]+$/, "Enter the full address, e.g. https://example.org"),
]);
const schema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(120),
  kind: z.enum(Object.keys(orgKindLabels) as [OrgKind, ...OrgKind[]]),
  tagline: z.string().trim().max(140, "Up to 140 characters"),
  mission: z.string().trim().max(1000, "Up to 1,000 characters"),
  description: z.string().trim().max(2000, "Up to 2,000 characters"),
  industry: z.string().trim().max(60),
  location: z.string().trim().max(80),
  website: optionalUrl,
  contact_email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(254)]),
});
type Values = z.infer<typeof schema>;

/** Organisation profile + light verification (website, official email, short description) on Supabase. */
export function LiveOrgProfile({ org }: { org: DbInstitution }) {
  const user = useSession((s) => s.user)!;
  const refreshUser = useSession((s) => s.refreshUser);
  const invalidate = useInvalidateOrg();
  const [logo, setLogo] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const logoPreview = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  const coverPreview = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover]);
  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    },
    [logoPreview, coverPreview],
  );
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: org.name,
      kind: org.kind,
      tagline: org.tagline,
      mission: org.mission,
      description: org.description,
      industry: org.industry,
      location: org.location,
      website: org.website,
      contact_email: org.contactEmail,
    },
  });
  const verified = org.verification === "verified";
  const pending = org.verification === "pending";
  const checks = [
    { ok: !!org.website, label: "Website" },
    { ok: !!org.contactEmail, label: "Official email" },
    { ok: org.description.trim().length >= 30, label: "Short description (30+ characters)" },
  ];
  const ready = checks.every((c) => c.ok);
  const domainMatch = emailMatchesWebsite(org.contactEmail, org.website);
  const err = (k: keyof Values) => errors[k]?.message;
  const identityChanged =
    verified &&
    (watch("name") !== org.name || watch("website") !== org.website || watch("contact_email") !== org.contactEmail);

  const save = handleSubmit(async (v) => {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const [logo_url, cover_url] = await Promise.all([
        logo ? uploadPostImage(sb, user.id, logo) : Promise.resolve(undefined),
        cover ? uploadPostImage(sb, user.id, cover) : Promise.resolve(undefined),
      ]);
      const next = await updateOrg(sb, org.id, {
        ...v,
        ...(logo_url ? { logo_url } : {}),
        ...(cover_url ? { cover_url } : {}),
      });
      reset({
        name: next.name,
        kind: next.kind,
        tagline: next.tagline,
        mission: next.mission,
        description: next.description,
        industry: next.industry,
        location: next.location,
        website: next.website,
        contact_email: next.contactEmail,
      });
      setLogo(null);
      setCover(null);
      toast.success("Organisation profile saved", {
        description:
          verified && next.verification === "pending"
            ? "You changed your name, website or email, so an admin will check it again."
            : undefined,
      });
      invalidate();
      void refreshUser();
    } catch (e) {
      toast.error("Couldn't save", { description: (e as Error).message });
    }
  });

  const submit = async () => {
    setSubmitting(true);
    try {
      await submitOrgVerification(getSupabase()!);
      toast.success("Submitted for verification", { description: "We'll notify you when an admin has checked it." });
      invalidate();
      void refreshUser();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Organisation profile"
        description="This is your public page. Verified organisations get a badge and can publish opportunities."
        actions={
          <Button asChild variant="outline">
            <Link href={`/org/${org.slug}`}>
              <ExternalLink /> View public page
            </Link>
          </Button>
        }
      />

      <section
        className={cn(
          "space-y-4 rounded-3xl p-5",
          verified ? "bg-success-soft" : pending ? "bg-info-soft" : "bg-warning-soft",
        )}
      >
        <div className="flex flex-wrap items-center gap-4">
          {verified ? (
            <ShieldCheck className="size-6 text-success" />
          ) : pending ? (
            <Clock className="size-6 text-info" />
          ) : (
            <ShieldAlert className="size-6 text-warning" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {verified ? "Verified organisation" : pending ? "Verification in review" : "Get verified to publish"}
            </p>
            <p className="text-sm text-muted-foreground">
              {verified
                ? `Checked by Commonplace${org.verifiedAt ? ` on ${formatDate(org.verifiedAt)}` : ""}. Changing your name, website or official email sends it back for a quick re-check.`
                : pending
                  ? `Submitted ${org.submittedAt ? formatDate(org.submittedAt) : "recently"}. An admin checks your website and official email by hand, usually within 2 working days.`
                  : "Add your website, an official email and a short description, save, then submit. An admin checks them by hand."}
            </p>
          </div>
          {!verified && !pending && (
            <Button onClick={submit} disabled={!ready || isDirty || submitting}>
              {submitting && <Loader2 className="animate-spin" />} Submit for verification
            </Button>
          )}
        </div>
        {!verified && !pending && (
          <ul className="grid gap-2 text-sm sm:grid-cols-3">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2 rounded-xl bg-card/70 px-3 py-2">
                {c.ok ? <Check className="size-4 text-success" /> : <X className="size-4 text-muted-foreground" />}
                {c.label}
              </li>
            ))}
          </ul>
        )}
        {!verified && ready && !domainMatch && (
          <p className="text-xs text-muted-foreground">
            Tip: an email on your website&apos;s domain (e.g. grants@yourorg.org) is quicker to verify than a personal
            address.
          </p>
        )}
        {isDirty && !verified && !pending && (
          <p className="text-xs text-muted-foreground">Save your changes before submitting.</p>
        )}
      </section>

      <form noValidate onSubmit={save} className="space-y-6 rounded-[28px] border bg-card p-5 sm:p-8">
        <div className="relative h-32 overflow-hidden rounded-2xl bg-secondary sm:h-40">
          <SmartImage src={coverPreview ?? org.cover} alt="" fill unoptimized={!!coverPreview} sizes="800px" />
          <label className="absolute right-3 bottom-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-card/90 px-3 py-1.5 text-xs font-medium shadow-sm hover:bg-card">
            <ImagePlus className="size-3.5" /> {org.cover || cover ? "Change cover" : "Add cover"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => setCover(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <div className="flex items-center gap-4">
          <AuthorAvatar
            author={{ type: "org", name: org.name, avatar: logoPreview ?? org.logo }}
            className="size-16 text-base"
          />
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-secondary">
            <ImagePlus className="size-4" /> {logo ? logo.name : "Upload logo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => setLogo(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="org-name" label="Organisation name" error={err("name")}>
            <Input id="org-name" aria-invalid={!!errors.name} {...register("name")} />
          </FormField>
          <FormField id="org-kind" label="Type">
            <select
              id="org-kind"
              {...register("kind")}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {Object.entries(orgKindLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="org-web" label="Website" error={err("website")}>
            <Input
              id="org-web"
              type="url"
              placeholder="https://"
              aria-invalid={!!errors.website}
              {...register("website")}
            />
          </FormField>
          <FormField
            id="org-email"
            label="Official email"
            hint="Shown on your public page. Ideally on your website's domain."
            error={err("contact_email")}
          >
            <Input id="org-email" type="email" aria-invalid={!!errors.contact_email} {...register("contact_email")} />
          </FormField>
          <FormField id="org-tagline" label="Tagline" optional error={err("tagline")} className="sm:col-span-2">
            <Input id="org-tagline" {...register("tagline")} />
          </FormField>
          <FormField
            id="org-desc"
            label="About"
            hint="What you do and who you support (30+ characters to verify)."
            error={err("description")}
            className="sm:col-span-2"
          >
            <Textarea id="org-desc" className="min-h-28" {...register("description")} />
          </FormField>
          <FormField id="org-mission" label="Mission" optional error={err("mission")} className="sm:col-span-2">
            <Textarea id="org-mission" {...register("mission")} />
          </FormField>
          <FormField id="org-industry" label="Industry" optional>
            <Input id="org-industry" {...register("industry")} />
          </FormField>
          <FormField id="org-location" label="Location" optional>
            <Input id="org-location" placeholder="e.g. Lagos, Nigeria" {...register("location")} />
          </FormField>
        </div>
        {identityChanged && (
          <p className="rounded-2xl bg-warning-soft p-3 text-sm">
            Saving a new name, website or email sends your organisation back for a quick re-check. Live opportunities
            stay up, but you can&apos;t publish new ones until it&apos;s done.
          </p>
        )}
        <div className="flex justify-end border-t pt-6">
          <Button type="submit" disabled={isSubmitting || (!isDirty && !logo && !cover)}>
            {isSubmitting && <Loader2 className="animate-spin" />} Save profile
          </Button>
        </div>
      </form>

      <section className="flex items-start gap-3 rounded-3xl border bg-card p-5">
        <Users className="mt-0.5 size-5 text-muted-foreground" />
        <div>
          <p className="font-semibold">Team members</p>
          <p className="text-sm text-muted-foreground">
            This login ({user.email}) is the organisation&apos;s only account for now. Team members with their own
            logins are coming later.
          </p>
        </div>
      </section>
    </div>
  );
}
