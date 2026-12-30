"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Building2, Eye, EyeOff, Loader2, MailCheck, Shield, UserRound } from "lucide-react";
import { afterAuth, goAfterAuth, safeNext, withNext } from "@/lib/redirect";
import { getSupabase, isFramed, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuthProviders } from "@/lib/supabase/providers";
import { useCaptcha } from "@/components/shared/captcha";
import { DEMO_MODE } from "@/config/demo";
import { authErrorMessage, authRedirect, loadAppUser } from "@/lib/supabase/auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { Skeleton } from "@/components/ui/skeleton";
import { RaiseJourney } from "./raise-journey";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { useSession } from "@/stores/session-store";
import { emailSchema, resetSchema, signInSchema, signUpSchema } from "./schemas";
import { orgKindLabels } from "@/mocks/institutions";
import type { z } from "zod";

const wait = (ms = 700) => new Promise((r) => setTimeout(r, ms));

export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export function Heading({ title, sub }: { title: string; sub: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

export function PasswordInput(props: React.ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? "text" : "password"} className="pr-11" {...props} />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-muted-foreground"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
    <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.3-4.7 3.3-8z" />
    <path
      fill="#34A853"
      d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"
    />
    <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7H2.1a11 11 0 0 0 0 9.9l3.7-2.8z" />
    <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z" />
  </svg>
);
const AppleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden>
    <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.3-.9a5 5 0 0 0-4.2 2.5c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.5a10 10 0 0 0 1.3-2.8 4.3 4.3 0 0 1-2.1-4.1zM13.9 5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z" />
  </svg>
);

/**
 * OAuth buttons. With Supabase configured, each provider appears only once it's enabled in the dashboard.
 * Inside an iframe (hosted preview) Google refuses to load, so sign-in continues in a new tab.
 */
function SocialButtons({ next }: { next?: string }) {
  const providers = useAuthProviders();
  const [busy, setBusy] = useState<string | null>(null);
  const real = isSupabaseConfigured();
  const show = real ? { google: !!providers?.google, apple: !!providers?.apple } : { google: true, apple: true };
  if (!show.google && !show.apple) return null;

  const start = async (provider: "google" | "apple") => {
    const sb = getSupabase();
    if (!sb) return toast("Social sign-in isn't connected in this demo");
    setBusy(provider);
    const framed = isFramed();
    const { data, error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: authRedirect(next ? safeNext(next) : ""), skipBrowserRedirect: framed },
    });
    if (error) {
      setBusy(null);
      return toast.error("Couldn't start sign-in", { description: authErrorMessage(error) });
    }
    if (framed && data.url) {
      window.open(data.url, "_blank", "noopener");
      setBusy(null);
      toast("Continue in the new tab", {
        description: "Google can't open inside this preview, so you'll finish signing in there.",
      });
    }
  };

  return (
    <>
      <div className={show.google && show.apple ? "grid grid-cols-2 gap-2" : "grid gap-2"}>
        {show.google && (
          <Button type="button" variant="outline" disabled={!!busy} onClick={() => start("google")}>
            {busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
            {show.apple ? "Google" : "Continue with Google"}
          </Button>
        )}
        {show.apple && (
          <Button type="button" variant="outline" disabled={!!busy} onClick={() => start("apple")}>
            {busy === "apple" ? <Loader2 className="animate-spin" /> : <AppleIcon />}
            {show.google ? "Apple" : "Continue with Apple"}
          </Button>
        )}
      </div>
      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const signIn = useSession((s) => s.signIn);
  const setAuthUser = useSession((s) => s.setAuthUser);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const captcha = useCaptcha();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signInSchema>>({ resolver: zodResolver(signInSchema) });

  /** Institution and admin remain simulated demo personas. */
  const demo = async (as: "member" | "admin" | "institution") => {
    await wait();
    signIn(as);
    toast.success("Welcome back", { description: "You're exploring a demo account." });
    router.push(as === "admin" ? "/admin" : as === "institution" ? "/workspace" : safeNext(next));
  };

  const submit = handleSubmit(async ({ email, password }) => {
    const sb = getSupabase();
    if (!sb) return demo("member");
    setUnconfirmed(null);
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: { captchaToken: captcha.token },
    });
    captcha.reset();
    if (error) {
      if (error.code === "email_not_confirmed") setUnconfirmed(email.trim());
      setError("root", { message: authErrorMessage(error) });
      return;
    }
    const user = await loadAppUser(sb, data.user);
    setAuthUser(user);
    toast.success(`Welcome back, ${user.name.split(" ")[0]}`);
    goAfterAuth(router, afterAuth(user, next));
  });

  return (
    <>
      <Heading
        title="Welcome back"
        sub={
          <>
            New here?{" "}
            <Link href={withNext("/sign-up", next)} className="font-medium text-foreground underline">
              Create an account
            </Link>
          </>
        }
      />
      <SocialButtons next={next} />
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.root && (
          <FormAlert>
            <p>{errors.root.message}</p>
            {unconfirmed && (
              <Link
                href={`/verify-email?${new URLSearchParams({ email: unconfirmed, ...(next ? { next: safeNext(next) } : {}) })}`}
                className="font-medium underline"
              >
                Resend the confirmation email
              </Link>
            )}
          </FormAlert>
        )}
        <FormField id="email" label="Email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
        </FormField>
        <FormField id="password" label="Password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
        </FormField>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium hover:underline">
            Forgot password?
          </Link>
        </div>
        {isSupabaseConfigured() && captcha.element}
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isSubmitting || (isSupabaseConfigured() && !captcha.ready)}
        >
          {isSubmitting && <Loader2 className="animate-spin" />}Sign in
        </Button>
      </form>
      {DEMO_MODE && (
        <>
          <p className="mt-6 text-center text-xs text-muted-foreground">Or explore a demo account</p>
          <div className="mt-1 grid gap-1 sm:grid-cols-2">
            <Button type="button" variant="ghost" className="text-muted-foreground" onClick={() => demo("institution")}>
              <Building2 /> Demo institution
            </Button>
            <Button type="button" variant="ghost" className="text-muted-foreground" onClick={() => demo("admin")}>
              <Shield /> Demo admin
            </Button>
          </div>
        </>
      )}
    </>
  );
}

export function SignUpForm({ next, type }: { next?: string; type?: string }) {
  const router = useRouter();
  const signUp = useSession((s) => s.signUp);
  const setAuthUser = useSession((s) => s.setAuthUser);
  const captcha = useCaptcha();
  const forRaise = next === "/create-raise";
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      accountType: type === "institution" && !forRaise ? "institution" : "individual",
      orgKind: "company",
    },
  });
  const accountType = watch("accountType");
  return (
    <>
      {forRaise && <RaiseJourney current={0} className="mb-8" />}
      <Heading
        title={
          forRaise
            ? "Create an account to start your Raise"
            : accountType === "institution"
              ? "Register your organisation"
              : "Create your account"
        }
        sub={
          <>
            Already have one?{" "}
            <Link href={withNext("/sign-in", next)} className="font-medium text-foreground underline">
              Sign in
            </Link>
          </>
        }
      />
      {/* Google sign-ups are always individual accounts; organisations get an email + password login. */}
      {accountType === "individual" && <SocialButtons next={next} />}
      <form
        onSubmit={handleSubmit(async (v) => {
          const target = next ? safeNext(next) : undefined;
          const q = new URLSearchParams({ email: v.email.trim() });
          if (target) q.set("next", target);
          const sb = getSupabase();
          // Real accounts. Organisations get their own login; the database creates the organisation record.
          if (sb) {
            const org = v.accountType === "institution";
            useSession.getState().signOut(); // drop any demo persona still signed in
            const { data, error } = await sb.auth.signUp({
              email: v.email.trim(),
              password: v.password,
              options: {
                data: org
                  ? {
                      name: v.name.trim(),
                      account_type: "institution",
                      org_name: v.orgName?.trim(),
                      org_kind: v.orgKind ?? "other",
                    }
                  : { name: v.name.trim(), account_type: "individual" },
                emailRedirectTo: authRedirect(target ?? ""),
                captchaToken: captcha.token,
              },
            });
            captcha.reset();
            if (error) {
              const message = authErrorMessage(error);
              if (/already exists/.test(message)) setError("email", { message });
              else if (error.code === "weak_password") setError("password", { message });
              else setError("root", { message });
              return;
            }
            // With email confirmation on, Supabase hides existing accounts by returning a user with no identities.
            if (data.user && data.user.identities?.length === 0) {
              setError("email", { message: "An account with this email already exists. Sign in instead." });
              return;
            }
            if (data.session && data.user) {
              // Email confirmation is turned off in Supabase: the user is signed in straight away.
              const user = await loadAppUser(sb, data.user);
              setAuthUser(user);
              goAfterAuth(router, afterAuth(user, target));
              return;
            }
            // Branded email links point at the Site URL without `next`; remember it for the callback.
            rememberAuthNext(target);
            router.push(`/verify-email?${q}`);
            return;
          }
          await wait();
          signUp({
            name: v.name.trim(),
            email: v.email.trim(),
            accountType: v.accountType,
            orgName: v.orgName?.trim(),
          });
          router.push(`/verify-email?${q}`);
        })}
        noValidate
        className="space-y-4"
      >
        {!forRaise && (
          <fieldset>
            <legend className="text-sm font-medium">Account type</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ["individual", "Individual", "Share work, raise for needs, apply to opportunities", UserRound],
                  [
                    "institution",
                    DEMO_MODE && !isSupabaseConfigured() ? "Organisation (demo)" : "Organisation",
                    "Brands, foundations, schools & NGOs posting opportunities",
                    Building2,
                  ],
                ] as const
              ).map(([val, t, d, I]) => (
                <label
                  key={val}
                  className="flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 has-[:checked]:border-foreground has-[:checked]:ring-4 has-[:checked]:ring-foreground/5"
                >
                  <input type="radio" value={val} {...register("accountType")} className="sr-only" />
                  <I className="size-4" />
                  <span className="text-sm font-medium">{t}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{d}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {errors.root && (
          <FormAlert>
            <p>{errors.root.message}</p>
          </FormAlert>
        )}
        {accountType === "institution" && (
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
            <FormField id="orgName" label="Organisation name" error={errors.orgName?.message}>
              <Input
                id="orgName"
                autoComplete="organization"
                aria-invalid={!!errors.orgName}
                {...register("orgName")}
              />
            </FormField>
            <FormField id="orgKind" label="Type">
              <select
                id="orgKind"
                className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
                {...register("orgKind")}
              >
                {Object.entries(orgKindLabels).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}
        <FormField
          id="name"
          label={accountType === "institution" ? "Your full name (account owner)" : "Full name"}
          error={errors.name?.message}
        >
          <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
        </FormField>
        <FormField
          id="email"
          label={accountType === "institution" ? "Login email" : "Email"}
          hint={accountType === "institution" ? "Use an address at your organisation's domain if you can." : undefined}
          error={errors.email?.message}
        >
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </FormField>
        <FormField
          id="password"
          label="Password"
          hint="8+ characters with at least one number"
          error={errors.password?.message}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
        </FormField>
        <div>
          <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--foreground)]"
              {...register("terms")}
              aria-invalid={!!errors.terms}
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="underline">
                Terms
              </Link>
              ,{" "}
              <Link href="/privacy" className="underline">
                Privacy policy
              </Link>{" "}
              and{" "}
              <Link href="/guidelines" className="underline">
                Community guidelines
              </Link>
              .
            </span>
          </label>
          {errors.terms && (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.terms.message}
            </p>
          )}
        </div>
        {isSupabaseConfigured() && captcha.element}
        <Button
          type="submit"
          size="lg"
          variant="lime"
          className="w-full"
          disabled={isSubmitting || (isSupabaseConfigured() && !captcha.ready)}
        >
          {isSubmitting && <Loader2 className="animate-spin" />}Create account
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {accountType === "institution"
            ? isSupabaseConfigured()
              ? "Your organisation gets its own login. Add your website and official email, and we'll verify it by hand before you publish."
              : "Institution accounts are a demo for now — saved only in this browser, and verification is simulated."
            : "One account to share work, create Raises, apply to opportunities and support others."}
        </p>
      </form>
    </>
  );
}

export function VerifyEmail({ email, next }: { email: string; next?: string }) {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  if (!hydrated) return <Skeleton className="h-80 w-full rounded-3xl" />;
  // Local (demo) institution sign-ups keep the simulated code screen.
  const simulated = !isSupabaseConfigured() || (user?.accountType === "institution" && user.authSource !== "supabase");
  return simulated ? <SimulatedVerifyEmail email={email} next={next} /> : <ConfirmEmail email={email} next={next} />;
}

const RESEND_COOLDOWN = 60;

/** Real Supabase confirmation: the user clicks the emailed link (or types the code, if the email template includes one). */
function ConfirmEmail({ email, next }: { email: string; next?: string }) {
  const router = useRouter();
  const user = useSession((s) => s.user);
  const setAuthUser = useSession((s) => s.setAuthUser);
  const target = next ? safeNext(next) : undefined;
  const [showCode, setShowCode] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const captcha = useCaptcha();

  // Confirmed in another tab of this browser? Supabase shares the session, so carry on here too.
  useEffect(() => {
    if (user?.authSource === "supabase") goAfterAuth(router, afterAuth(user, target), true);
  }, [user, router, target]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resend = async () => {
    const sb = getSupabase();
    if (!sb || !email) return;
    setError(null);
    const { error } = await sb.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: authRedirect(target ?? ""), captchaToken: captcha.token },
    });
    captcha.reset();
    if (error) return setError(authErrorMessage(error));
    setCooldown(RESEND_COOLDOWN);
    toast.success("Confirmation email sent", { description: `Check ${email} (and your spam folder).` });
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
    if (error || !data.user) {
      setBusy(false);
      return setError(error ? authErrorMessage(error) : "That code didn't work. Try again.");
    }
    const appUser = await loadAppUser(sb, data.user);
    setAuthUser(appUser);
    toast.success("Email confirmed");
    goAfterAuth(router, afterAuth(appUser, target));
  };

  return (
    <>
      {next === "/create-raise" && <RaiseJourney current={1} className="mb-8" />}
      <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-lime text-lime-foreground">
        <MailCheck className="size-6" />
      </span>
      <Heading
        title="Confirm your email"
        sub={
          <>
            We sent a confirmation link to <span className="font-medium text-foreground">{email || "your email"}</span>.
            Open it on this device to activate your account — you&apos;ll come straight back here to set up your
            profile.
          </>
        }
      />
      {error && (
        <div className="mb-4">
          <FormAlert>
            <p>{error}</p>
          </FormAlert>
        </div>
      )}
      {showCode ? (
        <form onSubmit={verify} className="space-y-4">
          <FormField id="otp" label="Code from the email">
            <Input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="h-14 text-center text-xl font-semibold tracking-[0.4em] tabular"
              autoFocus
            />
          </FormField>
          <Button type="submit" size="lg" className="w-full" disabled={code.length < 6 || busy}>
            {busy && <Loader2 className="animate-spin" />}Verify email
          </Button>
        </form>
      ) : (
        <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => setShowCode(true)}>
          Enter a code instead
        </Button>
      )}
      {captcha.enabled && cooldown === 0 && <div className="mt-4">{captcha.element}</div>}
      <Button
        type="button"
        variant="ghost"
        className="mt-3 w-full text-muted-foreground"
        disabled={cooldown > 0 || !email || !captcha.ready}
        onClick={resend}
      >
        {cooldown > 0 ? `Resend available in ${cooldown}s` : "Didn't get it? Resend email"}
      </Button>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Wrong address?{" "}
        <Link href={withNext("/sign-up", target)} className="underline">
          Start again
        </Link>{" "}
        ·{" "}
        <Link href={withNext("/sign-in", target)} className="underline">
          Already confirmed? Sign in
        </Link>
      </p>
    </>
  );
}

function SimulatedVerifyEmail({ email, next }: { email: string; next?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const full = code.join("").length === 6;
  return (
    <>
      {next === "/create-raise" && <RaiseJourney current={1} className="mb-8" />}
      <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-lime text-lime-foreground">
        <MailCheck className="size-6" />
      </span>
      <Heading
        title="Check your email"
        sub={
          <>
            We sent a 6-digit code to <span className="font-medium text-foreground">{email || "your email"}</span>. Any
            6 digits work in the demo.
          </>
        }
      />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await wait();
          if (useSession.getState().user?.accountType === "institution") router.push("/workspace/profile");
          else router.push(withNext("/onboarding", next ? safeNext(next) : undefined));
        }}
      >
        <fieldset className="flex justify-between gap-2">
          <legend className="sr-only">Verification code</legend>
          {code.map((c, i) => (
            <input
              key={i}
              id={`otp-${i}`}
              inputMode="numeric"
              maxLength={1}
              value={c}
              aria-label={`Digit ${i + 1}`}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                const next = [...code];
                next[i] = v;
                setCode(next);
                if (v && i < 5) document.getElementById(`otp-${i + 1}`)?.focus();
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !code[i] && i > 0) document.getElementById(`otp-${i - 1}`)?.focus();
              }}
              className="h-14 w-full rounded-xl border bg-card text-center text-xl font-semibold tabular outline-none focus:border-foreground/40 focus:ring-4 focus:ring-foreground/5"
            />
          ))}
        </fieldset>
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={!full || busy}>
          {busy && <Loader2 className="animate-spin" />}Verify email
        </Button>
      </form>
      <button
        className="mt-4 w-full cursor-pointer text-center text-sm text-muted-foreground hover:text-foreground"
        onClick={() => toast("Code resent (simulated)")}
      >
        Didn&apos;t get it? Resend code
      </button>
    </>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState<string | null>(null);
  const captcha = useCaptcha();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({ resolver: zodResolver(emailSchema) });
  if (sent)
    return (
      <>
        <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-sky text-sky-foreground">
          <MailCheck className="size-6" />
        </span>
        <Heading
          title="Check your inbox"
          sub={
            <>
              If an account exists for <span className="font-medium text-foreground">{sent}</span>, you&apos;ll get a
              reset link.
            </>
          }
        />
        {!isSupabaseConfigured() && (
          <Button asChild size="lg" className="w-full">
            <Link href="/reset-password">Open reset link (demo)</Link>
          </Button>
        )}
        <Button asChild variant={isSupabaseConfigured() ? "outline" : "ghost"} className="mt-2 w-full">
          <Link href="/sign-in">Back to sign in</Link>
        </Button>
      </>
    );
  return (
    <>
      <Heading title="Reset your password" sub="Enter your email and we'll send you a reset link." />
      <form
        onSubmit={handleSubmit(async (v) => {
          const sb = getSupabase();
          if (!sb) {
            await wait();
            return setSent(v.email);
          }
          const { error } = await sb.auth.resetPasswordForEmail(v.email.trim(), {
            redirectTo: authRedirect("/reset-password"),
            captchaToken: captcha.token,
          });
          captcha.reset();
          if (error) return setError("root", { message: authErrorMessage(error) });
          setSent(v.email.trim());
        })}
        noValidate
        className="space-y-4"
      >
        {errors.root && (
          <FormAlert>
            <p>{errors.root.message}</p>
          </FormAlert>
        )}
        <FormField id="email" label="Email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </FormField>
        {isSupabaseConfigured() && captcha.element}
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isSubmitting || (isSupabaseConfigured() && !captcha.ready)}
        >
          {isSubmitting && <Loader2 className="animate-spin" />}Send reset link
        </Button>
        <Button asChild variant="ghost" className="w-full">
          <Link href="/sign-in">Back to sign in</Link>
        </Button>
      </form>
    </>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const real = isSupabaseConfigured();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });

  if (!hydrated) return <Skeleton className="h-80 w-full rounded-3xl" />;
  // The emailed reset link signs the user in (via /auth/callback) before landing here.
  if (real && user?.authSource !== "supabase")
    return (
      <>
        <Heading
          title="Reset link needed"
          sub="Open the password reset link from your email on this device. Links expire after an hour and work once."
        />
        <Button asChild size="lg" className="w-full">
          <Link href="/forgot-password">Send a new reset link</Link>
        </Button>
        <Button asChild variant="ghost" className="mt-2 w-full">
          <Link href="/sign-in">Back to sign in</Link>
        </Button>
      </>
    );

  return (
    <>
      <Heading title="Choose a new password" sub="Make it something you haven't used before." />
      <form
        onSubmit={handleSubmit(async (v) => {
          const sb = getSupabase();
          if (!real || !sb || !user) {
            await wait();
            toast.success("Password updated (simulated)");
            return router.push("/sign-in");
          }
          const { error } = await sb.auth.updateUser({ password: v.password });
          if (error) {
            const message = authErrorMessage(error);
            if (error.code === "same_password" || error.code === "weak_password") setError("password", { message });
            else setError("root", { message });
            return;
          }
          toast.success("Password updated", { description: "You're signed in with your new password." });
          goAfterAuth(router, afterAuth(user, null));
        })}
        noValidate
        className="space-y-4"
      >
        {errors.root && (
          <FormAlert>
            <p>{errors.root.message}</p>
          </FormAlert>
        )}
        <FormField
          id="password"
          label="New password"
          hint="8+ characters with at least one number"
          error={errors.password?.message}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
        </FormField>
        <FormField id="confirm" label="Confirm password" error={errors.confirm?.message}>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...register("confirm")}
          />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}Update password
        </Button>
      </form>
    </>
  );
}

/**
 * Landing page for links in Supabase emails (sign-up confirmation, password reset, email change).
 * `createBrowserClient` exchanges the `?code=` (PKCE) automatically; `?token_hash=` links are verified here.
 */
const AUTH_NEXT_KEY = "cp-auth-next";
function rememberAuthNext(next: string | null | undefined) {
  try {
    if (next) localStorage.setItem(AUTH_NEXT_KEY, next);
    else localStorage.removeItem(AUTH_NEXT_KEY);
  } catch {
    /* storage unavailable */
  }
}
function takeAuthNext() {
  try {
    const v = localStorage.getItem(AUTH_NEXT_KEY);
    localStorage.removeItem(AUTH_NEXT_KEY);
    return v;
  } catch {
    return null;
  }
}

export function AuthCallback() {
  const router = useRouter();
  const setAuthUser = useSession((s) => s.setAuthUser);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const sb = getSupabase();
      if (!sb) return setError("Supabase isn't configured for this site.");
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      const next = url.searchParams.get("next") || takeAuthNext();
      const linkError = url.searchParams.get("error_description") ?? hash.get("error_description");
      if (linkError) return setError(linkError);

      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type") as EmailOtpType | null;
      if (tokenHash && type) {
        const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
        if (error) return !cancelled && setError(authErrorMessage(error));
      }
      let {
        data: { session },
      } = await sb.auth.getSession();
      const code = url.searchParams.get("code");
      if (!session && code) {
        const exchanged = await sb.auth.exchangeCodeForSession(code);
        if (exchanged.error) return !cancelled && setError(authErrorMessage(exchanged.error));
        session = exchanged.data.session;
      }
      if (!session) return !cancelled && setError("This link is invalid or has already been used.");
      const user = await loadAppUser(sb, session.user);
      if (cancelled) return;
      setAuthUser(user);
      goAfterAuth(router, afterAuth(user, next), true);
    })();
    return () => {
      cancelled = true;
    };
  }, [router, setAuthUser]);

  if (!error)
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-sm text-muted-foreground" aria-live="polite">
        <Loader2 className="size-6 animate-spin" />
        Signing you in…
      </div>
    );
  return (
    <>
      <Heading title="We couldn't sign you in" sub={error} />
      <p className="mb-6 text-sm text-muted-foreground">
        If you opened the link in a different browser or device, your email is probably already confirmed — just sign
        in. Otherwise, request a new link.
      </p>
      <Button asChild size="lg" className="w-full">
        <Link href="/sign-in">Sign in</Link>
      </Button>
      <Button asChild variant="ghost" className="mt-2 w-full">
        <Link href="/forgot-password">Send a new password reset link</Link>
      </Button>
    </>
  );
}
