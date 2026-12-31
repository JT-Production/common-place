"use client";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useForm, useFieldArray } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Eye,
  Loader2,
  Plus,
  Save,
  Trash2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { StepIndicator } from "@/components/shared/step-indicator";
import { Icon } from "@/components/shared/icon";
import { SmartImage } from "@/components/shared/smart-image";
import { Progress } from "@/components/ui/progress";
import { ImageUploader } from "./image-uploader";
import { basicsSchema, breakdownSchema, fundingSchema, needSchema, storySchema, type RaiseDraft } from "../schemas";
import {
  COMMONPLACE_FULFILMENT,
  PROOF_DEADLINE_DAYS,
  RECOMMENDED_DURATION_DAYS,
  refundRules,
} from "@/config/fulfilment";
import { categories, getCategory } from "@/mocks/categories";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { prepareImage } from "@/lib/supabase/storage";
import {
  deleteRaiseDraft,
  fetchMyLatestDraft,
  fetchRaiseById,
  raiseErrorMessage,
  raiseMediaUrl,
  raiseToDraft,
  saveRaiseDraft,
  submitRaise,
  uploadRaiseEvidence,
  uploadRaiseImage,
  type LiveRaise,
} from "@/lib/backend/raises";
import { useDraft } from "@/stores/draft-store";
import { useSession } from "@/stores/session-store";
import { formatDate, formatMoney, relative, now } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { ZodType } from "zod";
import type { CurrencyCode } from "@/types";

const STEPS = [
  "Category",
  "Basics",
  "Funding",
  "Story",
  "Media",
  "Breakdown",
  "Need & evidence",
  "Requirements",
  "Review",
];
const defaultDeadline = new Date(+now() + RECOMMENDED_DURATION_DAYS * 864e5).toISOString().slice(0, 10);
const minDeadline = new Date(+now() + 864e5).toISOString().slice(0, 10);

const empty: RaiseDraft = {
  categorySlug: "",
  title: "",
  excerpt: "",
  location: "",
  currency: "USD",
  goal: 0,
  fundingModel: "fixed",
  flexibleOutcome: "",
  deadline: defaultDeadline,
  story: "",
  breakdown: [{ label: "", amount: 0, spec: "" }],
  needSummary: "",
  substitutions: "",
  evidence: [],
  images: [],
  agreeGuidelines: false,
};

export function CreateRaiseWizard() {
  const user = useSession((s) => s.user);
  const { draft, step: savedStep, savedAt, save, reset: resetDraft, raiseId, setRaiseId } = useDraft();
  const [step, setStep] = useState(0);
  // Real-DB mode: the newest server-side draft (so a draft started on another device can be resumed).
  const [serverDraft, setServerDraft] = useState<LiveRaise | null>(null);
  const [evidenceUploading, setEvidenceUploading] = useState(false);
  const saving = useRef<Promise<string | null>>(Promise.resolve(null));
  const [resumeOffered, setResumeOffered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const form = useForm<RaiseDraft>({ defaultValues: empty, mode: "onTouched" });
  const {
    register,
    watch,
    setValue,
    getValues,
    setError,
    clearErrors,
    formState: { errors, isDirty },
    control,
    reset,
  } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "breakdown" });
  const v = watch();
  // Categories picked during onboarding are listed first.
  const myInterests = user?.interests ?? [];
  const orderedCategories = [
    ...categories.filter((c) => myInterests.includes(c.slug)),
    ...categories.filter((c) => !myInterests.includes(c.slug)),
  ];

  // Offer to resume an existing draft once the persisted store has hydrated.
  useEffect(() => {
    if (BACKEND) return;
    if (!resumeOffered && savedAt && Object.keys(draft).length) setResumeOffered(true);
  }, [savedAt, draft, resumeOffered]);

  // Real-DB mode: look for a draft saved to the account.
  const uid = user?.id;
  useEffect(() => {
    if (!BACKEND || !uid) return;
    const sb = getSupabase();
    if (!sb) return;
    let live = true;
    // "/create-raise?edit=<id>" opens a specific draft (or a rejected Raise being fixed) straight away.
    const editId = new URLSearchParams(window.location.search).get("edit");
    if (editId) {
      fetchRaiseById(sb, editId)
        .then((d) => {
          if (!live || !d || !["draft", "rejected"].includes(d.status) || d.creatorId !== uid) return;
          const values = raiseToDraft(d);
          reset({ ...empty, ...values, breakdown: values.breakdown ?? empty.breakdown } as RaiseDraft);
          setRaiseId(d.id);
          if (d.rejectReason) toast("Changes requested", { description: d.rejectReason, duration: 10000 });
        })
        .catch((e) => toast.error("Couldn't open that Raise", { description: raiseErrorMessage(e) }));
      return () => {
        live = false;
      };
    }
    fetchMyLatestDraft(sb, uid)
      .then((d) => {
        if (!live || !d) return;
        setServerDraft(d);
        setResumeOffered(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // Unsaved changes protection.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (isDirty && !done) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [isDirty, done]);

  const stepSchemas: (ZodType | null)[] = [
    basicsSchema.pick({ categorySlug: true }),
    basicsSchema.omit({ categorySlug: true }),
    fundingSchema,
    storySchema,
    null,
    breakdownSchema,
    needSchema,
    null,
    null,
  ];

  const validate = () => {
    clearErrors();
    const schema = stepSchemas[step];
    if (step === 4 && v.images.length === 0) {
      toast.error("Add at least one image");
      return false;
    }
    if (step === 7 && !v.agreeGuidelines) {
      setError("agreeGuidelines", { message: "Please confirm to continue" });
      return false;
    }
    if (!schema) return true;
    const res = schema.safeParse(getValues());
    if (res.success) return true;
    res.error.issues.forEach((i) => setError(i.path.join(".") as keyof RaiseDraft, { message: i.message }));
    if (step === 6 && res.error.issues.some((i) => i.path[0] === "evidence"))
      toast.error("Add at least one piece of evidence");
    return false;
  };

  /** Saves to the account (real-DB mode). Calls are chained so two saves never race. */
  const saveToServer = (values: RaiseDraft) => {
    const sb = getSupabase();
    if (!BACKEND || !sb) return Promise.resolve(null);
    saving.current = saving.current
      .catch(() => null)
      .then(async () => {
        const id = await saveRaiseDraft(sb, useDraft.getState().raiseId, values);
        setRaiseId(id);
        return id;
      });
    return saving.current;
  };

  const persist = (nextStep = step, silent = false) => {
    const { images, ...rest } = getValues();
    const values = { ...rest, images: images.filter((i) => !i.startsWith("blob:")) };
    save(values, nextStep);
    if (!BACKEND) {
      if (!silent) toast.success("Draft saved", { description: "Stored in this browser. You can resume anytime." });
      return;
    }
    saveToServer(values as RaiseDraft).then(
      () => !silent && toast.success("Draft saved", { description: "Saved to your account. Resume on any device." }),
      (e) => toast.error("Couldn't save your draft", { description: raiseErrorMessage(e) }),
    );
  };

  const uploadImage = async (file: File) => {
    const sb = getSupabase();
    if (!sb || !uid) throw new Error("Sign in again to upload");
    const blob = await prepareImage(file, { max: 1600, square: false });
    if (blob.size > 5 * 1024 * 1024) throw new Error("That image is still over 5MB after resizing");
    return uploadRaiseImage(sb, uid, "raises", blob, file.name);
  };

  const addEvidence = async (file: File, kind: "image" | "document" | "quote") => {
    if (!BACKEND) {
      setValue("evidence", [...getValues("evidence"), { name: file.name, kind }], { shouldDirty: true });
      clearErrors("evidence");
      return;
    }
    const sb = getSupabase();
    if (!sb || !uid) return toast.error("Sign in again to upload");
    if (file.size > 10 * 1024 * 1024) return toast.error(`${file.name} is over 10MB`);
    setEvidenceUploading(true);
    try {
      const path = await uploadRaiseEvidence(sb, uid, "evidence", file);
      setValue("evidence", [...getValues("evidence"), { name: file.name, kind, path }], { shouldDirty: true });
      clearErrors("evidence");
    } catch (e) {
      toast.error(`Couldn't upload ${file.name}`, { description: raiseErrorMessage(e) });
    } finally {
      setEvidenceUploading(false);
    }
  };

  const next = () => {
    if (!validate()) return;
    const n = Math.min(step + 1, STEPS.length - 1);
    persist(n, true);
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => {
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    setSubmitting(true);
    if (BACKEND) {
      const sb = getSupabase();
      try {
        if (!sb) throw new Error("Sign in again to submit");
        const { images, ...rest } = getValues();
        const id = await saveToServer({ ...rest, images: images.filter((i) => !i.startsWith("blob:")) } as RaiseDraft);
        if (!id) throw new Error("Couldn't save your draft");
        await submitRaise(sb, id);
      } catch (e) {
        toast.error("Couldn't submit your Raise", { description: raiseErrorMessage(e) });
        setSubmitting(false);
        return;
      }
    } else {
      await new Promise((r) => setTimeout(r, 1200));
    }
    setServerDraft(null);
    resetDraft();
    reset(empty);
    setDone(true);
    setSubmitting(false);
  };

  const breakdownTotal = useMemo(() => v.breakdown.reduce((a, b) => a + (Number(b.amount) || 0), 0), [v.breakdown]);
  const goal = Number(v.goal) || 0;
  const cur = v.currency as CurrencyCode;

  if (done)
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-lime text-lime-foreground">
          <Check className="size-9" />
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Submitted for review</h1>
        <p className="mt-2 text-muted-foreground">
          We&apos;ll check the need, evidence and specs against our guidelines and confirm them with you.{" "}
          {COMMONPLACE_FULFILMENT
            ? "Once funded, Commonplace assigns a vendor and delivers — you'll confirm receipt."
            : `Once funded, the money is paid out to you — then post a receipt or photo within ${PROOF_DEADLINE_DAYS} days.`}
        </p>
        <div className="mx-auto mt-6 flex max-w-sm items-center gap-3 rounded-2xl bg-orange-soft p-4 text-left text-sm text-warning">
          <Clock className="size-5 shrink-0" />
          {BACKEND
            ? "You'll get a notification when it's approved, or if anything needs changing. Once it's live you'll get a public link to share on WhatsApp, X, Instagram and email."
            : "Review time and requirements are still being decided. This submission is simulated."}
        </div>
        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
          <Button asChild>
            <Link href="/my-raises">Go to My Raises</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setDone(false);
              setStep(0);
            }}
          >
            Start another
          </Button>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl">
      {resumeOffered && step === 0 && !isDirty && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center">
          <Save className="size-5 text-muted-foreground" />
          <p className="flex-1 text-sm">
            <span className="font-medium">You have a saved draft</span>
            {(serverDraft?.title || draft.title) && <> — “{serverDraft?.title || draft.title}”</>}
            <span className="text-muted-foreground">
              {" "}
              · saved {serverDraft ? relative(serverDraft.createdAt) : savedAt ? relative(savedAt) : ""}
            </span>
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const sb = getSupabase();
                if (serverDraft && sb)
                  deleteRaiseDraft(sb, serverDraft.id).catch((e) =>
                    toast.error("Couldn't discard the draft", { description: raiseErrorMessage(e) }),
                  );
                setServerDraft(null);
                resetDraft();
                setResumeOffered(false);
              }}
            >
              Discard
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (serverDraft) {
                  const d = raiseToDraft(serverDraft);
                  reset({ ...empty, ...d, breakdown: d.breakdown ?? empty.breakdown } as RaiseDraft);
                  setStep(raiseId === serverDraft.id ? savedStep : 0);
                  setRaiseId(serverDraft.id);
                } else {
                  reset({ ...empty, ...draft } as RaiseDraft);
                  setStep(savedStep);
                }
                setResumeOffered(false);
                toast("Draft restored");
              }}
            >
              Resume draft
            </Button>
          </div>
        </div>
      )}

      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Create a Raise</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{STEPS[step]}</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => persist()}>
          <Save /> Save draft
        </Button>
      </div>
      <StepIndicator steps={STEPS} current={step} className="mb-8" />

      <div className="rounded-[28px] border bg-card p-5 sm:p-8">
        {step === 0 && (
          <fieldset>
            <legend className="text-sm text-muted-foreground">
              What best describes your Raise? You can add tags later.
            </legend>
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {orderedCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={v.categorySlug === c.slug}
                  onClick={() => {
                    setValue("categorySlug", c.slug, { shouldDirty: true });
                    clearErrors("categorySlug");
                  }}
                  className={cn(
                    "relative cursor-pointer rounded-2xl border p-4 text-left transition-colors",
                    v.categorySlug === c.slug ? "border-foreground ring-4 ring-foreground/5" : "hover:bg-secondary",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 items-center justify-center rounded-xl",
                      v.categorySlug === c.slug ? "bg-lime text-lime-foreground" : "bg-secondary",
                    )}
                  >
                    <Icon name={c.icon} className="size-4" />
                  </span>
                  {myInterests.includes(c.slug) && (
                    <span className="absolute top-3 right-3 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Your interest
                    </span>
                  )}
                  <p className="mt-3 text-sm font-medium">{c.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{c.description}</p>
                </button>
              ))}
            </div>
            {errors.categorySlug && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {errors.categorySlug.message}
              </p>
            )}
          </fieldset>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <FormField
              id="title"
              label="Raise title"
              hint={`${v.title.length}/80 · Clear and specific works best`}
              error={errors.title?.message}
            >
              <Input
                id="title"
                placeholder="e.g. Ìgbà — a photobook on Lagos youth culture"
                aria-invalid={!!errors.title}
                {...register("title")}
              />
            </FormField>
            <FormField
              id="excerpt"
              label="Short summary"
              hint={`${v.excerpt.length}/160 · Shown on cards and search results`}
              error={errors.excerpt?.message}
            >
              <Textarea id="excerpt" className="min-h-20" aria-invalid={!!errors.excerpt} {...register("excerpt")} />
            </FormField>
            <FormField id="location" label="Location" error={errors.location?.message}>
              <Input
                id="location"
                placeholder="City, Country"
                aria-invalid={!!errors.location}
                {...register("location")}
              />
            </FormField>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <FormField id="currency" label="Currency" error={errors.currency?.message}>
                {/* USD only at launch (docs/decisions.md). */}
                <NativeSelect id="currency" {...register("currency")}>
                  <option value="USD">USD — US dollar</option>
                </NativeSelect>
              </FormField>
              <FormField
                id="goal"
                label="Funding target"
                hint="Be realistic — you can explain the breakdown later."
                error={errors.goal?.message}
              >
                <Input
                  id="goal"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  className="tabular"
                  aria-invalid={!!errors.goal}
                  {...register("goal", { valueAsNumber: true })}
                />
              </FormField>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">Funding model</legend>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {(
                  [
                    [
                      "fixed",
                      "Fixed target",
                      "Recommended. If the target isn't reached by the deadline, every contribution is refunded.",
                    ],
                    [
                      "flexible",
                      "Flexible",
                      "Only if a partial amount still achieves something real. You must disclose it, and Commonplace must approve it.",
                    ],
                  ] as const
                ).map(([val, t, d]) => (
                  <label
                    key={val}
                    className="flex cursor-pointer gap-3 rounded-2xl border p-4 has-[:checked]:border-foreground has-[:checked]:ring-4 has-[:checked]:ring-foreground/5"
                  >
                    <input
                      type="radio"
                      value={val}
                      {...register("fundingModel")}
                      className="mt-0.5 size-4 accent-[var(--foreground)]"
                    />
                    <span>
                      <span className="block text-sm font-medium">{t}</span>
                      <span className="block text-xs text-muted-foreground">{d}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {v.fundingModel === "flexible" && (
              <FormField
                id="flexibleOutcome"
                label="What does partial funding achieve?"
                hint="Shown to supporters before they contribute. Reviewed at approval."
                error={errors.flexibleOutcome?.message}
              >
                <Textarea
                  id="flexibleOutcome"
                  placeholder="e.g. At 60%, we can still buy the camera body; the lens would be dropped."
                  aria-invalid={!!errors.flexibleOutcome}
                  {...register("flexibleOutcome")}
                />
              </FormField>
            )}
            <FormField
              id="deadline"
              label="Deadline"
              hint={`Required. ${RECOMMENDED_DURATION_DAYS} days is the recommended standard. Extensions need platform approval and are announced to supporters.`}
              error={errors.deadline?.message}
            >
              <Input
                id="deadline"
                type="date"
                min={minDeadline}
                aria-invalid={!!errors.deadline}
                {...register("deadline")}
              />
            </FormField>
            <div className="rounded-2xl bg-info-soft p-4 text-xs text-info">
              <p className="flex items-center gap-2 font-medium">
                <AlertCircle className="size-4 shrink-0" /> When contributions are refunded
              </p>
              <ul className="mt-2 list-disc space-y-0.5 pl-6">
                {refundRules.slice(0, 3).map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {step === 3 && (
          <FormField
            id="story"
            label="Your story"
            hint={`${v.story.length} characters · What are you building, why does it matter, and what will support make possible?`}
            error={errors.story?.message}
          >
            <Textarea
              id="story"
              className="min-h-72 leading-7"
              aria-invalid={!!errors.story}
              placeholder={
                "Start with who you are and what you're working on.\n\nThen explain what you need and why now.\n\nFinish with what supporters will see happen."
              }
              {...register("story")}
            />
          </FormField>
        )}

        {step === 4 && (
          <ImageUploader
            value={v.images}
            onChange={(imgs) => setValue("images", imgs, { shouldDirty: true })}
            upload={BACKEND ? uploadImage : undefined}
            resolve={BACKEND ? raiseMediaUrl : undefined}
          />
        )}

        {step === 5 && (
          <div>
            <p className="text-sm text-muted-foreground">
              List each item or service. Add specs (model, size, quantity) so{" "}
              {COMMONPLACE_FULFILMENT
                ? "Commonplace can procure exactly what you need."
                : "supporters know exactly what you'll buy."}
            </p>
            <ul className="mt-5 space-y-3">
              {fields.map((f, i) => (
                <li
                  key={f.id}
                  className="grid grid-cols-[1fr_110px_auto] items-start gap-2 sm:grid-cols-[1fr_130px_auto]"
                >
                  <div>
                    <Input
                      placeholder="e.g. Printing & binding"
                      aria-label={`Item ${i + 1} description`}
                      aria-invalid={!!errors.breakdown?.[i]?.label}
                      {...register(`breakdown.${i}.label`)}
                    />
                    {errors.breakdown?.[i]?.label && (
                      <p className="mt-1 text-xs text-destructive">{errors.breakdown[i]?.label?.message}</p>
                    )}
                  </div>
                  <div>
                    <Input
                      type="number"
                      placeholder="0"
                      className="tabular"
                      aria-label={`Item ${i + 1} amount`}
                      aria-invalid={!!errors.breakdown?.[i]?.amount}
                      {...register(`breakdown.${i}.amount`, { valueAsNumber: true })}
                    />
                    {errors.breakdown?.[i]?.amount && (
                      <p className="mt-1 text-xs text-destructive">{errors.breakdown[i]?.amount?.message}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="row-span-2"
                    onClick={() => remove(i)}
                    disabled={fields.length === 1}
                    aria-label="Remove item"
                  >
                    <Trash2 />
                  </Button>
                  <Input
                    placeholder="Specs, e.g. Canon EF 50mm f/1.8 STM, qty 1"
                    aria-label={`Item ${i + 1} specs`}
                    className="col-span-2 h-9 text-xs"
                    {...register(`breakdown.${i}.spec`)}
                  />
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => append({ label: "", amount: 0, spec: "" })}
            >
              <Plus /> Add item
            </Button>
            <div
              className={cn(
                "mt-6 flex items-center justify-between rounded-2xl p-4 text-sm tabular",
                breakdownTotal === goal ? "bg-success-soft text-success" : "bg-secondary",
              )}
            >
              <span>Breakdown total</span>
              <span className="font-semibold">
                {formatMoney(breakdownTotal, cur)} / {formatMoney(goal, cur)} target{" "}
                {breakdownTotal === goal && <Check className="inline size-4" />}
              </span>
            </div>
            {breakdownTotal !== goal && goal > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Tip: totals that match your target build trust. Difference:{" "}
                {formatMoney(Math.abs(goal - breakdownTotal), cur)}.
              </p>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <FormField
              id="needSummary"
              label="Exactly what's needed"
              hint={
                COMMONPLACE_FULFILMENT
                  ? "One clear sentence. This is confirmed at approval and used to brief the vendor."
                  : "One clear sentence. This is confirmed at approval and your proof of purchase is checked against it."
              }
              error={errors.needSummary?.message}
            >
              <Textarea
                id="needSummary"
                className="min-h-20"
                placeholder="e.g. One Canon EOS R50 body, a 50mm lens and two batteries, delivered to Lagos."
                aria-invalid={!!errors.needSummary}
                {...register("needSummary")}
              />
            </FormField>
            <FormField
              id="substitutions"
              label="Acceptable substitutions"
              optional
              hint={
                COMMONPLACE_FULFILMENT
                  ? "If the exact item isn't available, what would you accept? Recipients don't choose vendors."
                  : "If the exact item isn't available, what else would you buy? Agreed now so your proof matches."
              }
            >
              <Textarea
                id="substitutions"
                className="min-h-20"
                placeholder="e.g. Sony ZV-E10 with a comparable prime lens."
                {...register("substitutions")}
              />
            </FormField>
            <fieldset>
              <legend className="text-sm font-medium">Evidence</legend>
              <p className="text-xs text-muted-foreground">
                {BACKEND
                  ? "Quotes, photos or documents that show the need is real. Only you and the Commonplace review team can see these files."
                  : "Quotes, photos or documents that show the need is real. Uploads are simulated — only file names are kept."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(["quote", "image", "document"] as const).map((k) => (
                  <label
                    key={k}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                  >
                    <Plus className="size-3.5" /> Add{" "}
                    {k === "quote" ? "a quote" : k === "image" ? "a photo" : "a document"}
                    <input
                      type="file"
                      className="sr-only"
                      accept={
                        k === "image" ? "image/jpeg,image/png,image/webp" : ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                      }
                      disabled={evidenceUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void addEvidence(f, k);
                      }}
                    />
                  </label>
                ))}
              </div>
              {evidenceUploading && (
                <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground" role="status">
                  <Loader2 className="size-3.5 animate-spin" /> Uploading securely…
                </p>
              )}
              {v.evidence.length > 0 && (
                <ul className="mt-3 divide-y rounded-2xl border">
                  {v.evidence.map((ev, i) => (
                    <li key={`${ev.name}-${i}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] capitalize">{ev.kind}</span>
                      <span className="min-w-0 flex-1 truncate">{ev.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${ev.name}`}
                        onClick={() =>
                          setValue(
                            "evidence",
                            v.evidence.filter((_, j) => j !== i),
                            { shouldDirty: true },
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {errors.evidence && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {errors.evidence.message ?? "Add at least one piece of evidence"}
                </p>
              )}
            </fieldset>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border p-4">
              <ShieldCheck
                className={cn(
                  "mt-0.5 size-5",
                  user?.verification === "verified" ? "text-success" : "text-muted-foreground",
                )}
              />
              <div className="flex-1 text-sm">
                <p className="font-medium">
                  Identity verification: <span className="capitalize">{user?.verification ?? "unverified"}</span>
                </p>
                <p className="text-muted-foreground">
                  Verification requirements for creators are still being decided. Verified profiles display a badge.
                </p>
              </div>
              {user?.verification !== "verified" && (
                <Button asChild size="sm" variant="outline">
                  <Link href="/settings?tab=verification">Verify</Link>
                </Button>
              )}
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--foreground)]"
                checked={v.agreeGuidelines}
                onChange={(e) => {
                  setValue("agreeGuidelines", e.target.checked, { shouldDirty: true });
                  clearErrors("agreeGuidelines");
                }}
              />
              <span>
                I confirm this Raise is accurate, follows the{" "}
                <Link href="/guidelines" className="underline" target="_blank">
                  community guidelines
                </Link>
                , and does <strong>not</strong> offer ownership, equity or financial returns to supporters.
              </span>
            </label>
            {errors.agreeGuidelines && (
              <p role="alert" className="text-sm text-destructive">
                {errors.agreeGuidelines.message}
              </p>
            )}
          </div>
        )}

        {step === 8 && (
          <div className="space-y-6">
            <div className="overflow-hidden rounded-3xl border">
              <div className="relative aspect-[16/9] bg-secondary">
                {v.images[0] &&
                  (v.images[0].startsWith("blob:") ? (
                    <Image src={v.images[0]} alt="" fill unoptimized className="object-cover" />
                  ) : (
                    <SmartImage src={v.images[0]} alt="" fill sizes="700px" />
                  ))}
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-[#141414]">
                  <Eye className="size-3" /> Preview
                </span>
              </div>
              <div className="p-5">
                <p className="text-xs text-muted-foreground">
                  {getCategory(v.categorySlug)?.name} · {v.location}
                </p>
                <h2 className="mt-1 text-xl font-semibold">{v.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{v.excerpt}</p>
                <Progress value={0} className="mt-4" />
                <p className="mt-2 text-sm tabular">
                  <span className="font-semibold">{formatMoney(0, cur)}</span>{" "}
                  <span className="text-muted-foreground">of {formatMoney(goal, cur)}</span>
                </p>
              </div>
            </div>
            <dl className="divide-y rounded-2xl border text-sm">
              {[
                ["Category", getCategory(v.categorySlug)?.name, 0],
                ["Target", formatMoney(goal, cur), 2],
                ["Funding", v.fundingModel === "fixed" ? "Fixed target" : "Flexible (needs approval)", 2],
                ["Ends", v.deadline ? formatDate(v.deadline) : "—", 2],
                ["Story", `${v.story.length} characters`, 3],
                ["Images", `${v.images.length}`, 4],
                ["Breakdown", `${v.breakdown.length} items · ${formatMoney(breakdownTotal, cur)}`, 5],
                ["Evidence", `${v.evidence.length} file${v.evidence.length === 1 ? "" : "s"}`, 6],
              ].map(([k, val, s]) => (
                <div key={k as string} className="flex items-center justify-between gap-4 p-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="flex items-center gap-3 text-right font-medium">
                    {val}
                    <button
                      type="button"
                      className="cursor-pointer text-xs font-normal text-muted-foreground underline"
                      onClick={() => setStep(s as number)}
                    >
                      Edit
                    </button>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-2 border-t pt-6 sm:flex-row sm:justify-between">
          {step > 0 ? (
            <Button variant="ghost" onClick={back}>
              <ArrowLeft /> Back
            </Button>
          ) : (
            <Button asChild variant="ghost">
              <Link href="/my-raises">Cancel</Link>
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button size="lg" onClick={next}>
              Continue <ArrowRight />
            </Button>
          ) : (
            <Button size="lg" variant="lime" onClick={submit} disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />} Submit for review
            </Button>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        {BACKEND
          ? "Drafts are saved to your account each time you continue."
          : savedAt
            ? `Draft last saved ${relative(savedAt)} in this browser.`
            : "Drafts are saved in this browser."}
      </p>
    </div>
  );
}
