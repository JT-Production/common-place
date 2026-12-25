"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { authErrorMessage, authRedirect } from "@/lib/supabase/auth";
import { deleteMyAccount } from "@/lib/supabase/account";
import {
  BadgeCheck,
  Bell,
  CreditCard,
  Globe,
  KeyRound,
  Truck,
  Landmark,
  Lock,
  Monitor,
  Moon,
  Palette,
  Plus,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserRound,
  Eye,
  Upload,
  Clock,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusPill } from "@/components/shared/status-badge";
import { DemoBanner } from "@/components/shared/demo-banner";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { currencies } from "@/config/site";
import { COMMONPLACE_FULFILMENT, PROOF_DEADLINE_DAYS } from "@/config/fulfilment";
import { cn } from "@/lib/utils";

const sections = [
  { id: "account", label: "Personal info", Icon: UserRound },
  { id: "verification", label: "Verification", Icon: BadgeCheck },
  { id: "security", label: "Password & security", Icon: KeyRound },
  { id: "notifications", label: "Notifications", Icon: Bell },
  { id: "privacy", label: "Privacy", Icon: Eye },
  { id: "payments", label: "Payment methods", Icon: CreditCard },
  // MVP: creators are paid out directly, so they need a payout account instead of a delivery address.
  COMMONPLACE_FULFILMENT
    ? { id: "delivery", label: "Delivery details", Icon: Truck }
    : { id: "payout", label: "Payout account", Icon: Landmark },
  { id: "language", label: "Language & currency", Icon: Globe },
  { id: "appearance", label: "Appearance", Icon: Palette },
  { id: "danger", label: "Delete account", Icon: Trash2 },
] as const;
type SectionId = (typeof sections)[number]["id"];

export function SettingsView() {
  const params = useSearchParams();
  const router = useRouter();
  const active = (params.get("tab") as SectionId) || "account";
  const hydrated = useHydrated();
  const go = (id: string) => router.replace(`/settings?tab=${id}`, { scroll: false });

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your account, privacy and preferences." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav
          aria-label="Settings sections"
          className="-mx-4 no-scrollbar flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0"
        >
          {sections.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => go(id)}
              aria-current={active === id ? "page" : undefined}
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                active === id
                  ? "bg-card text-foreground ring-1 ring-border"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                id === "danger" && "text-destructive/80 lg:mt-4",
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">{hydrated && <Section id={active} />}</div>
      </div>
    </div>
  );
}

function Panel({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-[24px] border bg-card">
      <div className="p-5 sm:p-6">
        <h2 className="font-sans text-base font-semibold tracking-normal">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
      {footer && <div className="flex justify-end gap-2 border-t px-5 py-4 sm:px-6">{footer}</div>}
    </section>
  );
}

function ToggleRow({ title, desc, defaultOn = false }: { title: string; desc?: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        {desc && <span className="block text-xs text-muted-foreground">{desc}</span>}
      </span>
      <Switch
        checked={on}
        onCheckedChange={(v) => {
          setOn(v);
          toast("Preference saved");
        }}
        aria-label={title}
      />
    </label>
  );
}

const accountSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  email: z.string().email("Enter a valid email"),
  country: z.string().min(2),
});
const pwSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    next: z.string().min(8, "8+ characters").regex(/\d/, "Include a number"),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords don't match" });

function Section({ id }: { id: SectionId }) {
  const user = useSession((s) => s.user)!;
  const updateProfile = useSession((s) => s.updateProfile);
  const signOut = useSession((s) => s.signOut);
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [twoFA, setTwoFA] = useState(false);
  const [setup2FA, setSetup2FA] = useState(false);
  const [verifyStep, setVerifyStep] = useState<"idle" | "uploading" | "pending">(
    user.verification === "verified" ? "idle" : "idle",
  );

  const account = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: user.name, email: user.email, country: user.country },
  });
  const pw = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema) });

  switch (id) {
    case "account":
      return (
        <form
          noValidate
          onSubmit={account.handleSubmit(async (v) => {
            if (user.authSource === "supabase" && v.email.trim().toLowerCase() !== user.email.toLowerCase()) {
              const { error } = (await getSupabase()?.auth.updateUser(
                { email: v.email.trim() },
                { emailRedirectTo: authRedirect("/settings") },
              )) ?? { error: null };
              if (error) {
                account.setError("email", { message: authErrorMessage(error) });
                return;
              }
              toast.info("Check both inboxes", {
                description: "We sent confirmation links to your current and new email addresses.",
              });
            }
            const error = await updateProfile({ name: v.name, country: v.country });
            if (error) return;
            account.reset(user.authSource === "supabase" ? { ...v, email: user.email } : v);
            if (user.authSource !== "supabase") updateProfile({ email: v.email });
            toast.success("Saved");
          })}
        >
          <Panel
            title="Personal information"
            description="Private details used for your account and receipts."
            footer={
              <Button type="submit" disabled={!account.formState.isDirty}>
                Save changes
              </Button>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="s-name" label="Legal name" error={account.formState.errors.name?.message}>
                <Input id="s-name" {...account.register("name")} />
              </FormField>
              <FormField id="s-email" label="Email" error={account.formState.errors.email?.message}>
                <Input id="s-email" type="email" {...account.register("email")} />
              </FormField>
              <FormField id="s-country" label="Country of residence">
                <NativeSelect id="s-country" {...account.register("country")}>
                  {[
                    "Nigeria",
                    "Ghana",
                    "Kenya",
                    "United Kingdom",
                    "United States",
                    "Canada",
                    "Germany",
                    "France",
                    "Sweden",
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField id="s-phone" label="Phone" optional>
                <Input id="s-phone" type="tel" placeholder="+234" />
              </FormField>
            </div>
          </Panel>
        </form>
      );
    case "verification":
      return (
        <Panel
          title="Identity verification"
          description="Verified creators display a badge. Requirements are still being finalised."
        >
          <DemoBanner className="mb-5">Verification is simulated. No documents are uploaded or stored.</DemoBanner>
          <div className="flex items-center gap-4 rounded-2xl bg-secondary/60 p-4">
            <ShieldCheck
              className={cn("size-8", user.verification === "verified" ? "text-success" : "text-muted-foreground")}
            />
            <div className="flex-1">
              <p className="text-sm font-medium">Status</p>
              <p className="text-xs text-muted-foreground">
                {user.verification === "verified" ? "Verified on 20 Jul 2026" : "Not verified"}
              </p>
            </div>
            <StatusPill value={verifyStep === "pending" ? "under_review" : user.verification} />
          </div>
          {user.verification !== "verified" && (
            <div className="mt-5 space-y-3">
              {verifyStep === "pending" ? (
                <p className="flex items-center gap-2 rounded-2xl bg-info-soft p-4 text-sm text-info">
                  <Clock className="size-4" /> Submitted. We&apos;ll notify you once reviewed (simulated).
                </p>
              ) : (
                <>
                  <ol className="space-y-2 text-sm">
                    {["Government-issued ID", "Selfie check", "Proof of address (may be required)"].map((s, i) => (
                      <li key={s} className="flex items-center gap-3 rounded-xl border p-3">
                        <span className="flex size-6 items-center justify-center rounded-full bg-secondary text-xs">
                          {i + 1}
                        </span>
                        {s}
                      </li>
                    ))}
                  </ol>
                  <Button
                    disabled={verifyStep === "uploading"}
                    onClick={async () => {
                      setVerifyStep("uploading");
                      await new Promise((r) => setTimeout(r, 1200));
                      setVerifyStep("pending");
                      toast.success("Verification submitted (simulated)");
                    }}
                  >
                    {verifyStep === "uploading" ? <Loader2 className="animate-spin" /> : <Upload />} Start verification
                  </Button>
                </>
              )}
            </div>
          )}
        </Panel>
      );
    case "security":
      return (
        <div className="space-y-4">
          <form
            noValidate
            onSubmit={pw.handleSubmit(async (v) => {
              if (user.authSource === "supabase") {
                const sb = getSupabase();
                if (!sb) return;
                // Re-check the current password before changing it.
                const check = await sb.auth.signInWithPassword({ email: user.email, password: v.current });
                if (check.error) {
                  pw.setError("current", { message: "That isn't your current password" });
                  return;
                }
                const { error } = await sb.auth.updateUser({ password: v.next });
                if (error) {
                  pw.setError("next", { message: authErrorMessage(error) });
                  return;
                }
                pw.reset({ current: "", next: "", confirm: "" });
                toast.success("Password updated");
                return;
              }
              await new Promise((r) => setTimeout(r, 500));
              pw.reset({ current: "", next: "", confirm: "" });
              toast.success("Password updated (simulated)");
            })}
          >
            <Panel title="Change password" footer={<Button type="submit">Update password</Button>}>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="pw-c" label="Current" error={pw.formState.errors.current?.message}>
                  <Input id="pw-c" type="password" autoComplete="current-password" {...pw.register("current")} />
                </FormField>
                <FormField id="pw-n" label="New" error={pw.formState.errors.next?.message}>
                  <Input id="pw-n" type="password" autoComplete="new-password" {...pw.register("next")} />
                </FormField>
                <FormField id="pw-cf" label="Confirm" error={pw.formState.errors.confirm?.message}>
                  <Input id="pw-cf" type="password" autoComplete="new-password" {...pw.register("confirm")} />
                </FormField>
              </div>
            </Panel>
          </form>
          <Panel
            title="Two-factor authentication"
            description="Add a second step when signing in. (Interface only — not enforced in the demo.)"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Smartphone className="size-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Authenticator app</p>
                  <p className="text-xs text-muted-foreground">{twoFA ? "Enabled" : "Not set up"}</p>
                </div>
              </div>
              {twoFA ? (
                <ConfirmDialog
                  title="Turn off 2FA?"
                  description="Your account will be less secure."
                  destructive
                  confirmLabel="Turn off"
                  trigger={
                    <Button variant="outline" size="sm">
                      Disable
                    </Button>
                  }
                  onConfirm={() => {
                    setTwoFA(false);
                    toast("2FA disabled");
                  }}
                />
              ) : (
                <Button size="sm" onClick={() => setSetup2FA(true)}>
                  Set up
                </Button>
              )}
            </div>
            {setup2FA && !twoFA && (
              <div className="mt-5 grid gap-5 rounded-2xl bg-secondary/60 p-5 sm:grid-cols-[140px_1fr]">
                <div
                  className="grid aspect-square grid-cols-7 gap-0.5 rounded-xl bg-white p-2"
                  aria-label="QR code placeholder"
                >
                  {Array.from({ length: 49 }, (_, i) => (
                    <span key={i} className={(i * 7) % 3 === 0 || i % 5 === 0 ? "bg-[#141414]" : ""} />
                  ))}
                </div>
                <div>
                  <p className="text-sm">Scan with your authenticator app, then enter the 6-digit code.</p>
                  <div className="mt-3 flex gap-2">
                    <Input
                      placeholder="000000"
                      inputMode="numeric"
                      maxLength={6}
                      className="max-w-[140px] tabular"
                      aria-label="6-digit code"
                    />
                    <Button
                      onClick={() => {
                        setTwoFA(true);
                        setSetup2FA(false);
                        toast.success("2FA enabled (simulated)");
                      }}
                    >
                      Verify
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Panel>
          <Panel title="Active sessions">
            <ul className="divide-y text-sm">
              {[
                { d: "Chrome on macOS", l: "Lagos, NG · this device", cur: true },
                { d: "Safari on iPhone", l: "Lagos, NG · 2 days ago" },
              ].map((s) => (
                <li key={s.d} className="flex items-center justify-between py-3">
                  <span>
                    <span className="block font-medium">{s.d}</span>
                    <span className="text-xs text-muted-foreground">{s.l}</span>
                  </span>
                  {s.cur ? (
                    <StatusPill value="active" />
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => toast("Session revoked (simulated)")}>
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      );
    case "notifications":
      return (
        <Panel title="Notification preferences" description="Choose what you hear about.">
          <div className="divide-y">
            <ToggleRow title="New contributions" desc="When someone supports your Raise" defaultOn />
            <ToggleRow title="Updates from Raises you back" defaultOn />
            <ToggleRow title="New Raises from people you follow" defaultOn />
            <ToggleRow title="Milestones" desc="25%, 50%, 75% and fully funded" defaultOn />
            <ToggleRow title="Weekly digest" desc="Recommended Raises by email" />
            <ToggleRow title="Product news" />
          </div>
        </Panel>
      );
    case "privacy":
      return (
        <Panel title="Privacy" description="Profiles are public by default. Choose what others can see.">
          <div className="divide-y">
            <ToggleRow title="Public profile" defaultOn />
            <ToggleRow title="Show funding summary on my profile" defaultOn />
            <ToggleRow title="Show Raises I back on my profile" defaultOn />
            <ToggleRow title="Show contribution amounts on my profile" />
            <ToggleRow title="Contribute anonymously by default" />
            <ToggleRow title="Appear on the supporter leaderboard" defaultOn />
            <ToggleRow title="Appear in Discover and talent search" defaultOn />
          </div>
        </Panel>
      );
    case "payments":
      return (
        <Panel
          title="Payment methods"
          description="Used for contributions. Card details would be held by a payment provider — never by Commonplace."
        >
          <DemoBanner className="mb-4">No real payment methods are stored. These are display-only examples.</DemoBanner>
          <ul className="space-y-2">
            {[
              { b: "Visa", n: "4242", e: "12/28", def: true },
              { b: "Mastercard", n: "5100", e: "03/27" },
            ].map((c) => (
              <li key={c.n} className="flex items-center gap-3 rounded-2xl border p-4">
                <span className="flex h-8 w-12 items-center justify-center rounded-md bg-secondary text-[10px] font-bold">
                  {c.b.toUpperCase()}
                </span>
                <span className="flex-1 text-sm">
                  <span className="font-medium">•••• {c.n}</span>{" "}
                  <span className="text-muted-foreground">· exp {c.e}</span>
                </span>
                {c.def ? (
                  <StatusPill value="default" />
                ) : (
                  <ConfirmDialog
                    title="Remove card?"
                    description={`${c.b} ending ${c.n} will be removed.`}
                    destructive
                    confirmLabel="Remove"
                    trigger={
                      <Button variant="ghost" size="sm">
                        Remove
                      </Button>
                    }
                    onConfirm={() => toast("Card removed (simulated)")}
                  />
                )}
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => toast("Adding cards requires a payment provider integration")}
          >
            <Plus /> Add payment method
          </Button>
        </Panel>
      );
    case "delivery":
      return (
        <Panel
          title="Delivery details"
          description="Where Commonplace's vendor delivers items when one of your Raises is funded. Recipients don't receive funds directly."
          footer={<Button onClick={() => toast.success("Delivery details saved (simulated)")}>Save</Button>}
        >
          <DemoBanner className="mb-5">
            Shared only with the vendor assigned to a funded Raise, and only for that delivery. Stored in this browser
            in the demo.
          </DemoBanner>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="dl-name" label="Recipient name">
              <Input id="dl-name" defaultValue={user?.name} autoComplete="name" />
            </FormField>
            <FormField id="dl-phone" label="Phone for delivery">
              <Input id="dl-phone" type="tel" autoComplete="tel" placeholder="+234…" />
            </FormField>
            <FormField id="dl-addr" label="Address" className="sm:col-span-2">
              <Input id="dl-addr" autoComplete="street-address" />
            </FormField>
            <FormField id="dl-city" label="City">
              <Input id="dl-city" autoComplete="address-level2" />
            </FormField>
            <FormField id="dl-country" label="Country">
              <Input
                id="dl-country"
                autoComplete="country-name"
                defaultValue={user?.location?.split(",").pop()?.trim()}
              />
            </FormField>
            <FormField
              id="dl-notes"
              label="Access notes"
              optional
              className="sm:col-span-2"
              hint="e.g. gate code, best time to deliver"
            >
              <Input id="dl-notes" />
            </FormField>
          </div>
        </Panel>
      );
    case "payout":
      return (
        <Panel
          title="Payout account"
          description={`Where the money from your funded Raises is sent, minus fees. You must post proof of purchase within ${PROOF_DEADLINE_DAYS} days of each payout.`}
          footer={<Button onClick={() => toast.success("Payout account saved (simulated)")}>Save</Button>}
        >
          <DemoBanner className="mb-5">
            Payouts aren&apos;t live yet. In Phase 4 the account is verified by the payment provider and stored by them
            — not by Commonplace. Nothing entered here is saved.
          </DemoBanner>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="po-country" label="Country">
              <NativeSelect id="po-country" defaultValue="NG">
                <option value="NG">Nigeria</option>
                <option value="GH">Ghana</option>
                <option value="KE">Kenya</option>
                <option value="ZA">South Africa</option>
              </NativeSelect>
            </FormField>
            <FormField id="po-bank" label="Bank">
              <Input id="po-bank" placeholder="e.g. GTBank" autoComplete="off" />
            </FormField>
            <FormField id="po-number" label="Account number" hint="10 digits (NUBAN)">
              <Input id="po-number" inputMode="numeric" maxLength={10} autoComplete="off" />
            </FormField>
            <FormField id="po-name" label="Account name" hint="Must match your verified name">
              <Input id="po-name" defaultValue={user?.name} autoComplete="off" />
            </FormField>
          </div>
        </Panel>
      );
    case "language":
      return (
        <Panel
          title="Language & currency"
          footer={<Button onClick={() => toast.success("Preferences saved")}>Save</Button>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="lang" label="Language" hint="More languages planned">
              <NativeSelect id="lang" defaultValue="en">
                <option value="en">English</option>
                <option value="fr" disabled>
                  Français (soon)
                </option>
                <option value="yo" disabled>
                  Yorùbá (soon)
                </option>
                <option value="sw" disabled>
                  Kiswahili (soon)
                </option>
              </NativeSelect>
            </FormField>
            <FormField
              id="dcur"
              label="Display currency"
              hint="Approximate conversions; you always pay in the Raise's currency"
            >
              <NativeSelect id="dcur" defaultValue="USD">
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField id="tz" label="Time zone">
              <NativeSelect id="tz" defaultValue="Africa/Lagos">
                <option>Africa/Lagos</option>
                <option>Africa/Nairobi</option>
                <option>Europe/London</option>
                <option>America/New_York</option>
              </NativeSelect>
            </FormField>
          </div>
        </Panel>
      );
    case "appearance":
      return (
        <Panel title="Appearance" description="Choose how Commonplace looks. Saved on this device.">
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
            {[
              { v: "light", l: "Light", I: Sun },
              { v: "dark", l: "Dark", I: Moon },
              { v: "system", l: "System", I: Monitor },
            ].map(({ v, l, I }) => (
              <button
                key={v}
                role="radio"
                aria-checked={theme === v}
                onClick={() => setTheme(v)}
                className={cn(
                  "cursor-pointer rounded-2xl border p-4 text-left transition-colors",
                  theme === v ? "border-foreground ring-4 ring-foreground/5" : "hover:bg-secondary",
                )}
              >
                <div
                  className={cn(
                    "mb-4 h-20 rounded-xl border",
                    v === "dark"
                      ? "bg-[#101110]"
                      : v === "light"
                        ? "bg-[#f7f7f5]"
                        : "bg-gradient-to-r from-[#f7f7f5] to-[#101110]",
                  )}
                >
                  <div className="m-2 h-3 w-12 rounded-full bg-lime" />
                </div>
                <span className="flex items-center gap-2 text-sm font-medium">
                  <I className="size-4" />
                  {l}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      );
    case "danger":
      return (
        <Panel title="Delete account" description="Permanently delete your account and personal data.">
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li className="flex gap-2">
              <Lock className="mt-0.5 size-3.5 shrink-0" />
              Live Raises must be closed first.
            </li>
            <li className="flex gap-2">
              <Lock className="mt-0.5 size-3.5 shrink-0" />
              Transaction records may be retained where legally required.
            </li>
          </ul>
          <ConfirmDialog
            destructive
            requireReason
            title="Delete your account?"
            description={
              user.authSource === "supabase"
                ? "This permanently deletes your account, profile and photos. It cannot be undone."
                : "This cannot be undone. In the demo, you'll simply be signed out."
            }
            confirmLabel="Delete account"
            trigger={
              <Button variant="destructive" className="mt-5">
                <Trash2 /> Delete account
              </Button>
            }
            onConfirm={async () => {
              if (user.authSource === "supabase") {
                const sb = getSupabase();
                const id = toast.loading("Deleting your account…");
                const error = sb ? await deleteMyAccount(sb) : "Supabase isn't configured.";
                if (error) return toast.error("Couldn't delete your account", { id, description: error });
                signOut();
                toast.success("Your account has been deleted", { id });
              } else {
                signOut();
                toast("Account deleted (simulated)");
              }
              router.push("/");
            }}
          />
        </Panel>
      );
  }
}
