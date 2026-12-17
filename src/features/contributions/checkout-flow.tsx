"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Loader2,
  Lock,
  RefreshCcw,
  ShieldCheck,
  Wallet,
  XCircle,
  Receipt,
  FlaskConical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormField } from "@/components/shared/form-field";
import { StepIndicator } from "@/components/shared/step-indicator";
import { SmartImage } from "@/components/shared/smart-image";
import { Progress } from "@/components/ui/progress";
import { calculateFees, feeConfig } from "@/config/fees";
import { formatMoney, percent } from "@/lib/formatters";
import { useSession } from "@/stores/session-store";
import { useActivity } from "@/stores/activity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cardSchema, detailsSchema, type ContributorDetails } from "./schemas";
import type { RaiseWithCreator } from "@/services/types";
import type { Contribution } from "@/types";
import { cn } from "@/lib/utils";

const STEPS = ["Amount", "Your details", "Payment", "Review"];
const PRESETS = [10, 25, 50, 100, 250, 500];
type Method = Contribution["method"];
type Phase = "form" | "processing" | "success" | "failed";

export function CheckoutFlow({ raise }: { raise: RaiseWithCreator }) {
  const params = useSearchParams();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const addContribution = useActivity((s) => s.addContribution);

  const initial = Number(params.get("amount")) || 25;
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>("form");
  const reduceMotion = useReducedMotion();
  const [amount, setAmount] = useState<number>(initial);
  const [custom, setCustom] = useState(PRESETS.includes(initial) ? "" : String(initial));
  const [coverFees, setCoverFees] = useState(true);
  const [details, setDetails] = useState<ContributorDetails | null>(null);
  const [method, setMethod] = useState<Method>("card");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const fees = useMemo(
    () => calculateFees(amount, coverFees && feeConfig.allowContributorCoversFees),
    [amount, coverFees],
  );
  const money = (n: number, cents = true) => formatMoney(n, raise.currency, { cents });
  const amountError = amount < 1 ? "Enter at least 1" : amount > 10000 ? "Demo limit is 10,000" : null;

  const pay = async () => {
    setPhase("processing");
    await new Promise((r) => setTimeout(r, 1800));
    if (simulateFailure) {
      setPhase("failed");
      return;
    }
    const id = `ct-${Date.now().toString(36)}`;
    addContribution({
      id,
      raiseId: raise.id,
      contributorName: details!.anonymous ? "Anonymous" : details!.name,
      userId: user?.id,
      amount,
      fee: fees.processing + fees.platform,
      currency: raise.currency,
      date: new Date().toISOString(),
      status: "succeeded",
      anonymous: details!.anonymous,
      hideAmount: details!.hideAmount,
      message: details!.message || undefined,
      method,
    });
    setReceiptId(id);
    setPhase("success");
  };

  if (phase === "processing")
    return (
      <Centered>
        <Loader2 className="mx-auto size-10 animate-spin text-muted-foreground" />
        <h1 className="mt-6 text-2xl font-semibold">Processing your contribution…</h1>
        <p className="mt-2 text-sm text-muted-foreground">Simulated payment — no money is moving.</p>
      </Centered>
    );

  if (phase === "failed")
    return (
      <Centered>
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <XCircle className="size-8" />
        </span>
        <h1 className="mt-6 text-2xl font-semibold">Payment didn&apos;t go through</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Your card was declined (simulated). You haven&apos;t been charged. Try another method or try again.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
          <Button
            onClick={() => {
              setSimulateFailure(false);
              setPhase("form");
              setStep(2);
            }}
          >
            <RefreshCcw /> Try again
          </Button>
          <Button asChild variant="outline">
            <Link href={`/raises/${raise.slug}`}>Back to Raise</Link>
          </Button>
        </div>
      </Centered>
    );

  if (phase === "success")
    return (
      <Centered>
        {/* The one deliberate celebratory motion moment; skipped under prefers-reduced-motion. */}
        <motion.span
          initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          className="mx-auto flex size-20 items-center justify-center rounded-full bg-lime text-lime-foreground"
        >
          <Check className="size-9" />
        </motion.span>
        <p className="mt-6 text-xs font-medium tracking-wider text-muted-foreground uppercase">
          Simulated contribution recorded
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Thank you{details && !details.anonymous ? `, ${details.name.split(" ")[0]}` : ""}!
        </h1>
        <p className="mx-auto mt-2 max-w-md text-muted-foreground">
          You supported <span className="font-medium text-foreground">{raise.title}</span> with{" "}
          <span className="font-medium text-foreground tabular">{money(amount)}</span>. {raise.creator.name} will be
          notified.
        </p>
        <div className="mx-auto mt-8 max-w-sm rounded-2xl border bg-card p-5 text-left text-sm">
          <Row k="Receipt" v={<span className="font-mono text-xs tabular">{receiptId}</span>} />
          <Row k="Charged" v={money(fees.total)} />
          <Row k="Visibility" v={details?.anonymous ? "Anonymous" : "Public name"} />
        </div>
        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
          <Button asChild>
            <Link href={`/contributions/${receiptId}`}>
              <Receipt /> View receipt
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/raises/${raise.slug}`}>Back to Raise</Link>
          </Button>
        </div>
      </Centered>
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <Link
          href={`/raises/${raise.slug}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to Raise
        </Link>
        <StepIndicator steps={STEPS} current={step} className="mt-6" />

        <div className="mt-8 rounded-[28px] border bg-card p-5 sm:p-8">
          {step === 0 && (
            <section aria-labelledby="s-amount">
              <h1 id="s-amount" className="text-2xl font-semibold">
                How much would you like to contribute?
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">In {raise.currency}. Every amount helps.</p>
              <div className="mt-6 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Preset amounts">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    role="radio"
                    aria-checked={!custom && amount === p}
                    onClick={() => {
                      setAmount(p);
                      setCustom("");
                    }}
                    className={cn(
                      "h-14 cursor-pointer rounded-2xl border text-base font-semibold tabular transition-colors",
                      !custom && amount === p
                        ? "border-foreground bg-foreground text-background"
                        : "hover:bg-secondary",
                    )}
                  >
                    {formatMoney(p, raise.currency)}
                  </button>
                ))}
              </div>
              <FormField
                id="custom"
                label="Or enter a custom amount"
                className="mt-5"
                error={custom ? (amountError ?? undefined) : undefined}
              >
                <div className="relative">
                  <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-muted-foreground">
                    {raise.currency}
                  </span>
                  <Input
                    id="custom"
                    inputMode="decimal"
                    className="h-14 pl-14 text-lg font-semibold tabular"
                    placeholder="0"
                    value={custom}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d.]/g, "");
                      setCustom(v);
                      setAmount(Number(v) || 0);
                    }}
                    aria-invalid={!!(custom && amountError)}
                  />
                </div>
              </FormField>
              {feeConfig.allowContributorCoversFees && (
                <label className="mt-6 flex cursor-pointer items-start justify-between gap-4 rounded-2xl bg-secondary/60 p-4">
                  <span>
                    <span className="block text-sm font-medium">Cover processing fees</span>
                    <span className="block text-xs text-muted-foreground">
                      Adds {money(calculateFees(amount, true).processing)} so {raise.creator.name.split(" ")[0]}{" "}
                      receives your full {money(amount, false)}.
                    </span>
                  </span>
                  <Switch checked={coverFees} onCheckedChange={setCoverFees} aria-label="Cover processing fees" />
                </label>
              )}
              <Nav next={() => setStep(1)} disabled={!!amountError} />
            </section>
          )}

          {step === 1 && hydrated && (
            <DetailsStep
              defaults={
                details ?? {
                  name: user?.name ?? "",
                  email: user?.email ?? "",
                  anonymous: false,
                  hideAmount: false,
                  message: "",
                }
              }
              signedIn={!!user}
              onBack={() => setStep(0)}
              onNext={(d) => {
                setDetails(d);
                setStep(2);
              }}
            />
          )}

          {step === 2 && (
            <PaymentStep
              method={method}
              setMethod={setMethod}
              simulateFailure={simulateFailure}
              setSimulateFailure={setSimulateFailure}
              onBack={() => setStep(1)}
              onNext={() => setStep(3)}
            />
          )}

          {step === 3 && details && (
            <section aria-labelledby="s-review">
              <h1 id="s-review" className="text-2xl font-semibold">
                Review and confirm
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">Check everything before you confirm.</p>
              <dl className="mt-6 divide-y rounded-2xl border text-sm">
                <div className="p-4">
                  <Row k="Supporting" v={raise.title} />
                </div>
                <div className="space-y-2 p-4">
                  <Row k="Name shown" v={details.anonymous ? "Anonymous" : details.name} />
                  <Row k="Amount shown" v={details.hideAmount ? "Hidden" : "Visible"} />
                  <Row k="Receipt to" v={details.email} />
                  <Row
                    k="Payment"
                    v={{ card: "Card", bank_transfer: "Bank transfer", wallet: "Mobile wallet" }[method]}
                  />
                </div>
                {details.message && (
                  <div className="p-4">
                    <p className="text-muted-foreground">Message</p>
                    <p className="mt-1">“{details.message}”</p>
                  </div>
                )}
              </dl>
              <p className="mt-4 rounded-2xl bg-info-soft p-4 text-xs text-info">
                Contributions support the organiser. They are not investments and don&apos;t provide ownership or
                financial return. Refund policy: to be confirmed (see Trust &amp; safety).
              </p>
              <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  <ArrowLeft /> Back
                </Button>
                <Button variant="lime" size="lg" onClick={pay}>
                  <Lock /> Confirm {money(fees.total)}
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Summary */}
      <aside className="lg:pt-[92px]">
        <div className="sticky top-24 space-y-4">
          <div className="overflow-hidden rounded-[28px] border bg-card">
            <div className="relative h-36">
              <SmartImage src={raise.image} alt="" fill sizes="360px" />
            </div>
            <div className="p-5">
              <p className="text-xs text-muted-foreground">{raise.creator.name}</p>
              <p className="mt-0.5 leading-snug font-semibold">{raise.title}</p>
              <Progress value={percent(raise.raised, raise.goal)} className="mt-4" />
              <p className="mt-2 text-xs text-muted-foreground tabular">
                {formatMoney(raise.raised, raise.currency)} of {formatMoney(raise.goal, raise.currency)}
              </p>
            </div>
          </div>
          <div className="rounded-[28px] border bg-card p-5" aria-live="polite">
            <h2 className="font-sans text-sm font-semibold tracking-normal">Fee breakdown</h2>
            <dl className="mt-4 space-y-2.5 text-sm tabular">
              <Row k="Your contribution" v={money(amount)} />
              <Row
                k={`Processing (est. ${(feeConfig.processingRate * 100).toFixed(1)}% + ${money(feeConfig.processingFixed)})`}
                v={
                  coverFees ? (
                    money(fees.processing)
                  ) : (
                    <span className="text-muted-foreground">Deducted from creator</span>
                  )
                }
              />
              <Row k="Platform fee" v={money(fees.platform)} />
              <div className="border-t pt-3">
                <Row
                  k={<span className="font-semibold text-foreground">You pay</span>}
                  v={<span className="text-base font-semibold">{money(fees.total)}</span>}
                />
              </div>
              <Row k="Toward the need (est.)" v={money(fees.creatorReceives)} />
            </dl>
            <p className="mt-4 flex items-start gap-1.5 text-[11px] text-muted-foreground">
              <FlaskConical className="mt-0.5 size-3 shrink-0" />
              Illustrative fees from config/fees.ts. Final fee policy not yet decided.
            </p>
          </div>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" /> Simulated checkout · no real charge
          </p>
        </div>
      </aside>
    </div>
  );
}

function DetailsStep({
  defaults,
  signedIn,
  onBack,
  onNext,
}: {
  defaults: ContributorDetails;
  signedIn: boolean;
  onBack: () => void;
  onNext: (d: ContributorDetails) => void;
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ContributorDetails>({ resolver: zodResolver(detailsSchema), defaultValues: defaults });
  const anonymous = watch("anonymous");
  const hideAmount = watch("hideAmount");
  return (
    <form onSubmit={handleSubmit(onNext)} noValidate aria-labelledby="s-details">
      <h1 id="s-details" className="text-2xl font-semibold">
        Your details
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {signedIn ? (
          "Prefilled from your account."
        ) : (
          <>
            Contributing as a guest.{" "}
            <Link href="/sign-in" className="underline">
              Sign in
            </Link>{" "}
            to track contributions.
          </>
        )}
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <FormField id="c-name" label="Full name" error={errors.name?.message}>
          <Input id="c-name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
        </FormField>
        <FormField id="c-email" label="Email for receipt" error={errors.email?.message}>
          <Input id="c-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </FormField>
      </div>
      <div className="mt-5 space-y-2">
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-secondary/60 p-4">
          <span>
            <span className="block text-sm font-medium">Contribute anonymously</span>
            <span className="block text-xs text-muted-foreground">
              Your name won&apos;t appear publicly. The organiser and Commonplace may still see it.
            </span>
          </span>
          <Switch
            checked={anonymous}
            onCheckedChange={(v) => setValue("anonymous", v)}
            aria-label="Contribute anonymously"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-secondary/60 p-4">
          <span>
            <span className="block text-sm font-medium">Hide amount</span>
            <span className="block text-xs text-muted-foreground">Show your support without the amount.</span>
          </span>
          <Switch checked={hideAmount} onCheckedChange={(v) => setValue("hideAmount", v)} aria-label="Hide amount" />
        </label>
      </div>
      <FormField id="c-msg" label="Message to the organiser" optional className="mt-5" error={errors.message?.message}>
        <Textarea id="c-msg" placeholder="Say something encouraging…" {...register("message")} className="min-h-24" />
      </FormField>
      <Nav back={onBack} submit />
    </form>
  );
}

function PaymentStep({
  method,
  setMethod,
  simulateFailure,
  setSimulateFailure,
  onBack,
  onNext,
}: {
  method: Method;
  setMethod: (m: Method) => void;
  simulateFailure: boolean;
  setSimulateFailure: (v: boolean) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(cardSchema),
    defaultValues: { number: "4242 4242 4242 4242", expiry: "12/28", cvc: "123" },
  });
  const methods = [
    { v: "card" as const, label: "Card", d: "Visa, Mastercard, Verve", I: CreditCard },
    { v: "bank_transfer" as const, label: "Bank transfer", d: "Pay from your bank", I: Building2 },
    { v: "wallet" as const, label: "Mobile wallet", d: "M-Pesa, MoMo & more", I: Wallet },
  ];
  return (
    <form
      onSubmit={
        method === "card"
          ? handleSubmit(onNext)
          : (e) => {
              e.preventDefault();
              onNext();
            }
      }
      noValidate
      aria-labelledby="s-pay"
    >
      <h1 id="s-pay" className="text-2xl font-semibold">
        Payment method
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Availability will depend on your country once providers are chosen.
      </p>
      <div className="mt-6 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Payment method">
        {methods.map(({ v, label, d, I }) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={method === v}
            onClick={() => setMethod(v)}
            className={cn(
              "cursor-pointer rounded-2xl border p-4 text-left transition-colors",
              method === v ? "border-foreground ring-4 ring-foreground/5" : "hover:bg-secondary",
            )}
          >
            <I className="size-5" />
            <p className="mt-3 text-sm font-medium">{label}</p>
            <p className="text-xs text-muted-foreground">{d}</p>
          </button>
        ))}
      </div>
      {method === "card" ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-orange-soft px-3 py-2 text-xs text-warning">
            Test values only. Card details are validated in the browser and immediately discarded.
          </div>
          <FormField id="cc" label="Card number" error={errors.number?.message}>
            <Input
              id="cc"
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={!!errors.number}
              {...register("number")}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField id="exp" label="Expiry" error={errors.expiry?.message}>
              <Input
                id="exp"
                placeholder="MM/YY"
                autoComplete="off"
                aria-invalid={!!errors.expiry}
                {...register("expiry")}
              />
            </FormField>
            <FormField id="cvc" label="CVC" error={errors.cvc?.message}>
              <Input id="cvc" inputMode="numeric" autoComplete="off" aria-invalid={!!errors.cvc} {...register("cvc")} />
            </FormField>
          </div>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl bg-secondary/60 p-4 text-sm text-muted-foreground">
          You&apos;ll be redirected to complete payment with your {method === "wallet" ? "wallet provider" : "bank"}{" "}
          after confirming (simulated).
        </p>
      )}
      <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
        <input
          type="checkbox"
          checked={simulateFailure}
          onChange={(e) => setSimulateFailure(e.target.checked)}
          className="accent-[var(--foreground)]"
        />
        Demo: simulate a failed payment
      </label>
      <Nav back={onBack} submit label="Review" />
    </form>
  );
}

function Nav({
  back,
  next,
  submit,
  disabled,
  label = "Continue",
}: {
  back?: () => void;
  next?: () => void;
  submit?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
      {back ? (
        <Button type="button" variant="ghost" onClick={back}>
          <ArrowLeft /> Back
        </Button>
      ) : (
        <span />
      )}
      <Button type={submit ? "submit" : "button"} size="lg" onClick={next} disabled={disabled}>
        {label} <ArrowRight />
      </Button>
    </div>
  );
}

function Row({ k, v }: { k: React.ReactNode; v: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center" role="status">
      {children}
    </div>
  );
}
