"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, ChevronLeft, Loader2, Paperclip, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/headers";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/stores/session-store";
import { getSupabase } from "@/lib/supabase/client";
import { applyToOpportunity, DOC_ACCEPT, uploadPrivateFile, validateDoc } from "@/lib/backend/orgs";
import { formatDate, todayIso } from "@/lib/formatters";
import { useDbOpportunity, useMyDbApplications } from "./use-db-opportunities";
import { NewTabLink } from "@/components/shared/new-tab-link";

const BUCKET = "application-docs";
const MAX_EXTRA = 3;

const schema = z.object({
  pitch: z
    .string()
    .trim()
    .min(30, "Tell them a bit more (at least 30 characters)")
    .max(600, "Keep it under 600 characters"),
  why: z.string().trim().min(30, "At least 30 characters").max(1200, "Keep it under 1,200 characters"),
  portfolio: z.union([z.literal(""), z.string().trim().url("Enter a full URL, e.g. https://…")]),
  consent: z.literal(true, { message: "Please confirm to continue" }),
});
type Values = z.infer<typeof schema>;

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);

/** Real application form: uploads documents to private storage, then submits through `apply_to_opportunity`. */
export function DbApplyForm({ slug }: { slug: string }) {
  const user = useSession((s) => s.user);
  const { data: o, isLoading } = useDbOpportunity(slug);
  const mine = useMyDbApplications();
  const qc = useQueryClient();
  const router = useRouter();
  const [files, setFiles] = useState<Record<string, File>>({});
  const [extras, setExtras] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { pitch: "", why: "", portfolio: "", consent: undefined as unknown as true },
  });

  if (!user) return null;
  if (isLoading || mine.isLoading)
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    );
  const back = (msg: string) => (
    <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
      <h1 className="text-2xl font-semibold">{msg}</h1>
      <Button asChild variant="outline">
        <Link href={o ? `/opportunities/${o.slug}` : "/opportunities"}>Back</Link>
      </Button>
    </div>
  );
  if (!o || !o.org) return back("This opportunity isn't available");
  if (user.accountType === "institution") return back("Organisation accounts can't apply to opportunities");
  const existing = mine.data?.find((a) => a.opportunityId === o.id);
  if (existing)
    return (
      <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
        <h1 className="text-2xl font-semibold">You&apos;ve already applied</h1>
        <Button asChild>
          <Link href={`/applications/${existing.id}`}>View your application</Link>
        </Button>
      </div>
    );
  if (o.status !== "open") return back("Applications for this opportunity are closed");
  if (!o.applyOnPlatform) return back("Apply on the organisation's own site");
  if (o.opensAt > todayIso()) return back(`Applications open ${formatDate(o.opensAt)}`);

  const org = o.org;
  const missing = o.requiredDocuments.filter((d) => !files[d]);
  const busy = step !== null;

  const pick = (file: File | undefined, onOk: (f: File) => void) => {
    if (!file) return;
    const err = validateDoc(file);
    setFileError(err);
    if (!err) onOk(file);
  };

  const submit = handleSubmit(async (v) => {
    if (missing.length) {
      setFileError(`Attach: ${missing.join(", ")}`);
      return;
    }
    const sb = getSupabase()!;
    const uploaded: string[] = [];
    try {
      const all = [
        ...o.requiredDocuments.map((label) => ({ label, file: files[label] })),
        ...extras.map((file) => ({ label: "Additional document", file })),
      ];
      const docs = [];
      for (const [i, { label, file }] of all.entries()) {
        setStep(`Uploading ${i + 1} of ${all.length}…`);
        const path = await uploadPrivateFile(sb, BUCKET, user.id, file);
        uploaded.push(path);
        docs.push({ label, path, name: file.name, size: file.size, mime: file.type });
      }
      setStep("Submitting…");
      const id = await applyToOpportunity(sb, {
        opportunityId: o.id,
        pitch: v.pitch,
        answers: [{ q: "Why you, and why now?", a: v.why }],
        portfolio: v.portfolio || null,
        docs,
      });
      await Promise.all(
        [["my-apps"], ["opportunity"], ["public-opps"], ["org-page"]].map((k) => qc.invalidateQueries({ queryKey: k })),
      );
      toast.success("Application sent", { description: `${org.name} will review it — we'll notify you of updates.` });
      router.push(`/applications/${id}`);
    } catch (e) {
      // Don't leave orphaned files in storage if the application didn't go through.
      if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded);
      toast.error("Couldn't send your application", { description: e instanceof Error ? e.message : String(e) });
      setStep(null);
    }
  });

  return (
    <form noValidate className="mx-auto max-w-3xl space-y-6" onSubmit={submit}>
      <Link
        href={`/opportunities/${o.slug}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> {o.title}
      </Link>
      <PageHeader
        eyebrow={`Apply · ${org.name}`}
        title={o.title}
        description={`Closes ${formatDate(o.closesAt)}.${o.instructions ? ` ${o.instructions}` : ""}`}
      />

      <section className="space-y-4 rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex items-center gap-3 rounded-2xl bg-secondary p-3 text-sm">
          <span className="min-w-0 flex-1">
            Applying as <span className="font-medium">{user.name}</span> — your public profile and portfolio are shared
            with {org.name}.
          </span>
          <NewTabLink href={`/u/${user.username}`} className="shrink-0 text-xs font-medium underline">
            Preview
          </NewTabLink>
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

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Documents</legend>
          <p className="text-xs text-muted-foreground">
            PDF, Word or image, up to 10 MB each. Only {org.name} and you can open them.
          </p>
          <ul className="space-y-2">
            {o.requiredDocuments.map((d) => (
              <li key={d}>
                <FileRow
                  label={d}
                  required
                  file={files[d]}
                  disabled={busy}
                  onPick={(f) => pick(f, (ok) => setFiles((s) => ({ ...s, [d]: ok })))}
                  onClear={() =>
                    setFiles((s) => {
                      const next = { ...s };
                      delete next[d];
                      return next;
                    })
                  }
                />
              </li>
            ))}
            {extras.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <FileRow
                  label="Additional document"
                  file={f}
                  disabled={busy}
                  onPick={() => {}}
                  onClear={() => setExtras((s) => s.filter((_, j) => j !== i))}
                />
              </li>
            ))}
          </ul>
          {extras.length < MAX_EXTRA && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-secondary has-[:disabled]:opacity-50">
              <Plus className="size-3.5" /> Add another document
              <input
                type="file"
                accept={DOC_ACCEPT}
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  pick(e.target.files?.[0], (ok) => setExtras((s) => [...s, ok]));
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {fileError && (
            <p role="alert" className="text-xs text-destructive">
              {fileError}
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
      <div className="flex items-center justify-end gap-2">
        {step && <span className="mr-auto text-sm text-muted-foreground">{step}</span>}
        <Button asChild variant="outline" type="button">
          <Link href={`/opportunities/${o.slug}`}>Cancel</Link>
        </Button>
        <Button type="submit" variant="lime" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Submit application
        </Button>
      </div>
    </form>
  );
}

function FileRow({
  label,
  required,
  file,
  disabled,
  onPick,
  onClear,
}: {
  label: string;
  required?: boolean;
  file?: File;
  disabled?: boolean;
  onPick: (f: File | undefined) => void;
  onClear: () => void;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${file ? "border-foreground bg-secondary" : ""}`}
    >
      {file ? (
        <CheckCircle2 className="size-4 shrink-0 text-success" />
      ) : (
        <Paperclip className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {label}
          {required && !file && <span className="text-muted-foreground"> · required</span>}
        </span>
        {file && (
          <span className="block truncate text-xs text-muted-foreground">
            {file.name} · {kb(file.size)}
          </span>
        )}
      </span>
      {file ? (
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          aria-label={`Remove ${label}`}
          className="rounded-full p-1 hover:bg-background"
        >
          <X className="size-4" />
        </button>
      ) : (
        <label className="shrink-0 cursor-pointer rounded-full border bg-background px-3 py-1 text-xs font-medium hover:bg-secondary">
          Choose file
          <input
            type="file"
            accept={DOC_ACCEPT}
            className="sr-only"
            disabled={disabled}
            aria-label={`Upload ${label}`}
            onChange={(e) => {
              onPick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
