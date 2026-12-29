"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { AppShell } from "@/components/layouts/app-shell";
import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { FormField } from "@/components/shared/form-field";
import { useCaptcha } from "@/components/shared/captcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FormAlert, PasswordInput } from "@/features/auth/auth-forms";
import { signInSchema } from "@/features/auth/schemas";
import { getSupabase } from "@/lib/supabase/client";
import { authErrorMessage, loadAppUser } from "@/lib/supabase/auth";
import { useSession } from "@/stores/session-store";
import type { User } from "@/types";

type Access =
  | { state: "checking" }
  | { state: "admin" }
  | { state: "signed-out" }
  | { state: "member"; name: string; username: string };

/**
 * The admin console's front door (real accounts). Admins see the console; everyone else sees a separate
 * admin sign-in page, never the member app. The server verifies admins up front when the session cookie
 * reaches it (`isServerAdmin`); this component covers every other case by checking the session and
 * `profiles.role` in the browser. Admin data itself is protected by RLS and `is_admin()` in the RPCs.
 */
export function AdminAccess({ children }: { children: React.ReactNode }) {
  const [access, setAccess] = useState<Access>({ state: "checking" });
  const storeUserId = useSession((s) => s.user?.id);
  const setAuthUser = useSession((s) => s.setAuthUser);

  const check = useCallback(async () => {
    const next = await resolveAccess(setAuthUser).catch((): Access => ({ state: "signed-out" }));
    setAccess(next);
  }, [setAuthUser]);

  useEffect(() => {
    let active = true;
    void resolveAccess(setAuthUser)
      .catch((): Access => ({ state: "signed-out" }))
      .then((next) => {
        if (active) setAccess(next);
      });
    return () => {
      active = false;
    };
  }, [setAuthUser, storeUserId]);

  if (access.state === "admin") return <AppShell variant="admin">{children}</AppShell>;
  return (
    <AdminFrame>
      {access.state === "checking" ? (
        <div className="space-y-3">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : access.state === "member" ? (
        <NotAnAdmin name={access.name} username={access.username} onSwitch={() => setAccess({ state: "signed-out" })} />
      ) : (
        <AdminSignInForm onSignedIn={check} />
      )}
    </AdminFrame>
  );
}

/** Who is signed in in this browser, and are they an admin? */
async function resolveAccess(setAuthUser: (u: User) => void): Promise<Access> {
  const sb = getSupabase();
  const { data } = sb ? await sb.auth.getUser() : { data: { user: null } };
  if (!sb || !data.user) return { state: "signed-out" };
  const user = await loadAppUser(sb, data.user, useSession.getState().user);
  if (user.role !== "admin") return { state: "member", name: user.name, username: user.username };
  // Keep the shell (sidebar, menus) in step with the verified account.
  if (useSession.getState().user?.id !== user.id) setAuthUser(user);
  return { state: "admin" };
}

/** Standalone layout for the admin sign-in: no member sidebar or navigation. */
function AdminFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo href="/admin" />
          <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            <Shield className="size-3" /> Admin
          </span>
        </div>
        <ThemeToggle />
      </div>
      <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</main>
      <p className="text-center text-xs text-muted-foreground">
        Looking for your account?{" "}
        <Link href="/sign-in" className="font-medium text-foreground underline">
          Member sign-in
        </Link>
      </p>
    </div>
  );
}

function AdminSignInForm({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const router = useRouter();
  const setAuthUser = useSession((s) => s.setAuthUser);
  const captcha = useCaptcha();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signInSchema>>({ resolver: zodResolver(signInSchema) });

  const submit = handleSubmit(async ({ email, password }) => {
    const sb = getSupabase();
    if (!sb) return setError("root", { message: "Sign-in isn't configured on this deployment." });
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: { captchaToken: captcha.token },
    });
    captcha.reset();
    if (error) return setError("root", { message: authErrorMessage(error) });
    const user = await loadAppUser(sb, data.user);
    if (user.role !== "admin") {
      // Don't leave a member signed in from the admin door.
      await sb.auth.signOut({ scope: "local" });
      useSession.setState({ user: null });
      return setError("root", {
        message: "This account doesn't have admin access. Members sign in on the regular sign-in page.",
      });
    }
    setAuthUser(user);
    toast.success(`Welcome back, ${user.name.split(" ")[0]}`);
    await onSignedIn();
    router.refresh(); // re-render server parts with the new session when the cookie is available
  });

  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Admin sign-in</h1>
        <p className="mt-2 text-sm text-muted-foreground">For Commonplace staff. Use your admin account.</p>
      </div>
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.root && (
          <FormAlert>
            <p>{errors.root.message}</p>
          </FormAlert>
        )}
        <FormField id="admin-email" label="Email" error={errors.email?.message}>
          <Input
            id="admin-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
        </FormField>
        <FormField id="admin-password" label="Password" error={errors.password?.message}>
          <PasswordInput
            id="admin-password"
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
        {captcha.element}
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting || !captcha.ready}>
          {isSubmitting && <Loader2 className="animate-spin" />}Sign in to admin
        </Button>
      </form>
    </>
  );
}

function NotAnAdmin({ name, username, onSwitch }: { name: string; username: string; onSwitch: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">Admin sign-in</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        You&apos;re signed in as <span className="font-medium text-foreground">{name}</span> (@{username}), which
        isn&apos;t an admin account.
      </p>
      <div className="mt-6 grid gap-2">
        <Button
          size="lg"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await getSupabase()?.auth.signOut({ scope: "local" });
            useSession.setState({ user: null });
            onSwitch();
          }}
        >
          <Shield /> Sign in with an admin account
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/feed">
            <ArrowLeft /> Back to Commonplace
          </Link>
        </Button>
      </div>
    </div>
  );
}
