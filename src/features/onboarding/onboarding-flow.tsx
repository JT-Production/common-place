"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, Camera, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { SESSION_LOST } from "@/lib/supabase/auth";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { AvatarUploadButton } from "@/components/shared/avatar-upload";
import { Skeleton } from "@/components/ui/skeleton";
import { FormField } from "@/components/shared/form-field";
import { StepIndicator } from "@/components/shared/step-indicator";
import { Icon } from "@/components/shared/icon";
import { RaiseJourney } from "@/features/auth/raise-journey";
import { categories } from "@/mocks/categories";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { safeNext, withNext } from "@/lib/redirect";
import { cn } from "@/lib/utils";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  username: z
    .string()
    .trim()
    .min(3, "At least 3 characters")
    .max(24, "24 characters max")
    .regex(/^[a-z0-9._]+$/, "Lowercase letters, numbers, dots and underscores"),
  headline: z.string().trim().min(3, "Add a short headline").max(60, "60 characters max"),
  location: z.string().trim().min(2, "Where are you based?"),
  bio: z.string().max(280, "Keep it under 280 characters").optional(),
});
type Profile = z.infer<typeof profileSchema>;
type StepKey = "profile" | "interests" | "done";

const STEPS: StepKey[] = ["profile", "interests", "done"];
const LABELS: Record<StepKey, string> = { profile: "Profile", interests: "Interests", done: "Done" };

export function OnboardingFlow({ next }: { next?: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const completeOnboarding = useSession((s) => s.completeOnboarding);

  const target = next ? safeNext(next) : undefined;
  // Arriving from "Start a Raise" shows the Raise journey strip and ends with "Start my Raise".
  const forRaise = target === "/create-raise";

  const [stepIndex, setStepIndex] = useState(0);
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [saving, setSaving] = useState(false);
  const step = STEPS[stepIndex];

  const form = useForm<Profile>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? "",
      username: user?.username ?? "",
      headline: user?.headline ?? "",
      location: user?.location ?? "",
      bio: user?.bio ?? "",
    },
    resetOptions: { keepDirtyValues: true },
  });
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = form;

  // Onboarding needs an account. Signed-out visitors go to sign-up and come back here.
  useEffect(() => {
    if (hydrated && !user) router.replace(withNext("/sign-up", target ?? "/onboarding"));
  }, [hydrated, user, router, target]);

  if (!hydrated || !user)
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );

  const finish = async () => {
    const p = getValues();
    setSaving(true);
    const error = await completeOnboarding({
      name: p.name.trim(),
      username: p.username.trim(),
      headline: p.headline.trim(),
      location: p.location.trim(),
      bio: p.bio?.trim() || undefined,
      interests,
    });
    setSaving(false);
    if (error) {
      if (/username/i.test(error)) {
        // Send them back to the profile step with the message on the username field.
        setStepIndex(STEPS.indexOf("profile"));
        form.setError("username", { message: error });
      } else if (error === SESSION_LOST) {
        toast.error("Please sign in again", {
          description: "Your session ended before we could save. Sign in and you'll come straight back here.",
          action: {
            label: "Sign in",
            onClick: () => router.push(withNext("/sign-in", withNext("/onboarding", target))),
          },
        });
      } else toast.error("Couldn't save your profile", { description: error });
      return;
    }
    setStepIndex(STEPS.indexOf("done"));
  };

  const goNext = () => {
    const nextKey = STEPS[stepIndex + 1];
    if (nextKey === "done") void finish();
    else setStepIndex(stepIndex + 1);
  };
  const back = () => setStepIndex((i) => Math.max(0, i - 1));

  return (
    <div className="mx-auto w-full max-w-2xl">
      {forRaise ? (
        <RaiseJourney current={step === "done" ? 3 : 2} className="mb-10" />
      ) : (
        <StepIndicator steps={STEPS.map((k) => LABELS[k])} current={stepIndex} className="mb-10" />
      )}

      {step === "profile" && (
        <form onSubmit={handleSubmit(goNext)} noValidate>
          {forRaise && <p className="mb-2 text-xs font-medium text-muted-foreground">Quick profile · 1 of 2</p>}
          <h1 className="text-3xl font-semibold tracking-tight">
            {forRaise ? "First, who's behind this Raise?" : "Set up your profile"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {forRaise
              ? "Supporters back people as much as projects. This appears on your Raise page."
              : "This is how supporters and other creators will see you."}
          </p>
          <div className="mt-8 flex items-center gap-4">
            <span className="relative flex size-20 items-center justify-center overflow-hidden rounded-full bg-secondary">
              {user.avatar ? (
                <Avatar src={user.avatar} name={user.name} className="size-20" />
              ) : (
                <Camera className="size-6 text-muted-foreground" aria-hidden />
              )}
            </span>
            <div>
              <AvatarUploadButton />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Optional · JPG, PNG or WebP · a clear face photo builds trust
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <FormField id="name" label="Display name" error={errors.name?.message}>
              <Input id="name" autoComplete="name" {...register("name")} aria-invalid={!!errors.name} />
            </FormField>
            <FormField id="username" label="Username" error={errors.username?.message}>
              <div className="relative">
                <span className="absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                <Input
                  id="username"
                  className="pl-7"
                  autoCapitalize="none"
                  {...register("username")}
                  aria-invalid={!!errors.username}
                />
              </div>
            </FormField>
            <FormField
              id="headline"
              label="Headline"
              hint="e.g. Documentary filmmaker, Indie game studio"
              error={errors.headline?.message}
            >
              <Input id="headline" {...register("headline")} aria-invalid={!!errors.headline} />
            </FormField>
            <FormField id="location" label="Location" error={errors.location?.message}>
              <Input
                id="location"
                placeholder="City, Country"
                autoComplete="address-level2"
                {...register("location")}
                aria-invalid={!!errors.location}
              />
            </FormField>
            <FormField id="bio" label="Short bio" optional error={errors.bio?.message} className="sm:col-span-2">
              <Textarea id="bio" {...register("bio")} placeholder="What are you working on, and why does it matter?" />
            </FormField>
          </div>
          <div className="mt-8 flex justify-end">
            <Button type="submit" size="lg">
              Continue <ArrowRight />
            </Button>
          </div>
        </form>
      )}

      {step === "interests" && (
        <div>
          {forRaise && <p className="mb-2 text-xs font-medium text-muted-foreground">Quick profile · 2 of 2</p>}
          <h1 className="text-3xl font-semibold tracking-tight">
            {forRaise ? "What do you make?" : "What are you into?"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {forRaise
              ? "Pick one or more. They tag your profile and help the right supporters find you."
              : "Pick one or more. We'll use these to recommend Raises and people."}
          </p>
          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {categories.map((c) => {
              const on = interests.includes(c.slug);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setInterests((p) => (on ? p.filter((x) => x !== c.slug) : [...p, c.slug]))}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3.5 text-left text-sm font-medium transition-colors",
                    on ? "border-transparent bg-lime text-lime-foreground" : "bg-card hover:bg-secondary",
                  )}
                >
                  <Icon name={c.icon} className="size-4 shrink-0" /> <span className="flex-1">{c.name}</span>
                  {on && <Check className="size-4" aria-hidden />}
                </button>
              );
            })}
          </div>
          <div className="mt-8 flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={back}>
              <ArrowLeft /> Back
            </Button>
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-muted-foreground sm:inline" aria-live="polite">
                {interests.length} selected
              </span>
              <Button size="lg" disabled={interests.length < 1 || saving} onClick={goNext}>
                {saving && <Loader2 className="animate-spin" />}Finish <ArrowRight />
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="text-center">
          <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-lime text-lime-foreground">
            <Check className="size-9" />
          </span>
          <h1 className="mt-6 text-3xl font-semibold tracking-tight">
            {forRaise ? "Now, let's build your Raise" : "You're all set"}
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
            {forRaise
              ? "Your profile is ready. Next you'll describe what you're building and what you need — your draft saves as you go."
              : "Your profile is ready. Share your work, back people you believe in, or start a Raise whenever you need one."}
          </p>

          {/* Preview of how they'll appear on a Raise page */}
          <div className="mx-auto mt-8 flex max-w-sm items-center gap-3 rounded-2xl border bg-card p-4 text-left">
            <Avatar src={user.avatar} name={user.name} className="size-12" />
            <div className="min-w-0">
              <p className="truncate font-medium">{user.name}</p>
              <p className="truncate text-sm text-muted-foreground">{user.headline}</p>
              {user.location && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <MapPin className="size-3" aria-hidden /> {user.location}
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">How you&apos;ll appear to supporters</p>

          <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
            {forRaise ? (
              <>
                <Button variant="lime" size="lg" onClick={() => router.push("/create-raise")}>
                  Start my Raise <ArrowRight />
                </Button>
                <Button size="lg" variant="outline" onClick={() => router.push("/dashboard")}>
                  I&apos;ll do it later
                </Button>
              </>
            ) : (
              <>
                <Button variant="lime" size="lg" onClick={() => router.push(target ?? "/feed")}>
                  {target ? "Continue" : "Go to my feed"} <ArrowRight />
                </Button>
                <Button size="lg" variant="outline" onClick={() => router.push("/create-raise")}>
                  Start a Raise
                </Button>
              </>
            )}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            Want a verified badge?{" "}
            <Link href="/settings?tab=verification" className="underline">
              Verify your identity
            </Link>{" "}
            (simulated) — you can do it any time.
          </p>
        </div>
      )}
    </div>
  );
}
