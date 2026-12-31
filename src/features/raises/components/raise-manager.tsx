"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Download,
  Eye,
  CalendarClock,
  Check,
  PackageCheck,
  Megaphone,
  Pencil,
  Users,
  Wallet,
  Target,
  TrendingUp,
  Info,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MetricCard } from "@/components/shared/metric-card";
import { DotChart } from "@/components/shared/dot-chart";
import { DataTable } from "@/components/shared/data-table";
import { RaiseStatusBadge, StatusPill } from "@/components/shared/status-badge";
import { FormField } from "@/components/shared/form-field";
import { Avatar } from "@/components/ui/avatar";
import { DemoBanner } from "@/components/shared/demo-banner";
import { FundingAreaChart } from "@/features/analytics/analytics-charts";
import { raiseSeries } from "@/mocks/analytics";
import { recentContributionsFor } from "@/mocks/contributions";
import { calculateFees } from "@/config/fees";
import { daysLeft, formatDate, formatMoney, formatNumber, percent, relative } from "@/lib/formatters";
import type { RaiseWithCreator } from "@/services/types";
import type { Fulfilment, RaiseUpdate } from "@/types";
import { FulfilmentTracker } from "./fulfilment-tracker";
import { PayoutTracker } from "./payout-tracker";
import { ProofForm } from "./proof-form";
import { usePayout } from "../payout";
import { COMMONPLACE_FULFILMENT, PROOF_DEADLINE_DAYS } from "@/config/fulfilment";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import {
  PUBLIC_STATUSES,
  postRaiseUpdate,
  raiseErrorMessage,
  requestRaiseExtension,
  withdrawRaise,
  type LiveRaise,
} from "@/lib/backend/raises";
import { ShareRaiseButton } from "./share-raise";
import { RaiseLiveCelebration, RaiseShareStats } from "./raise-share-stats";

const updateSchema = z.object({
  title: z.string().trim().min(4, "Add a title"),
  body: z.string().trim().min(20, "Write at least 20 characters"),
});

export function RaiseManager({ raise }: { raise: RaiseWithCreator }) {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [updates, setUpdates] = useState<RaiseUpdate[]>(raise.updates);
  // Real-DB mode: no contributions until payments launch (Phase 4), so no charts or supporter lists yet.
  const series = BACKEND ? [] : raiseSeries(raise.id);
  const supporters = BACKEND ? [] : recentContributionsFor(raise.id, 24);
  const isLive = PUBLIC_STATUSES.includes(raise.status);
  const rejectReason = (raise as LiveRaise).rejectReason;
  const editable = raise.status === "draft" || raise.status === "rejected";
  const [withdrawing, setWithdrawing] = useState(false);
  const pct = percent(raise.raised, raise.goal);
  const last14 = series.slice(-14);
  const avg = raise.contributors ? raise.raised / raise.contributors : 0;
  const [confirmed, setConfirmed] = useState(false);
  const [extension, setExtension] = useState(raise.extensionRequest);
  const fulfilment: Fulfilment | undefined =
    raise.fulfilment && confirmed
      ? {
          ...raise.fulfilment,
          stage: "fulfilled",
          events: [
            ...raise.fulfilment.events,
            { stage: "fulfilled", date: new Date().toISOString(), note: "You confirmed receipt." },
          ],
        }
      : raise.fulfilment;
  const payout = usePayout(raise);
  const needsProof = ["awaiting_proof", "overdue", "flagged"].includes(payout.stage);
  const estFees = calculateFees(raise.raised / Math.max(1, raise.contributors), false).processing * raise.contributors;
  const shareable = { slug: raise.slug, title: raise.title, creatorName: raise.creator.name, excerpt: raise.excerpt };
  // Arriving from the "Your Raise is live" notification (?live=1) opens the share moment.
  const [celebrate, setCelebrate] = useState(() => params.get("live") === "1");
  const showCelebration = celebrate && raise.status === "active";
  const dismissCelebration = () => {
    setCelebrate(false);
    const u = new URL(window.location.href);
    u.searchParams.delete("live");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof updateSchema>>({ resolver: zodResolver(updateSchema) });

  return (
    <div className="space-y-6">
      <Link
        href="/my-raises"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> My Raises
      </Link>
      <PageHeader
        title={raise.title}
        description={`Created ${formatDate(raise.createdAt)} · Ends ${formatDate(raise.deadline)}`}
        actions={
          <>
            {BACKEND && raise.status === "pending" && (
              <Button
                variant="outline"
                disabled={withdrawing}
                onClick={async () => {
                  setWithdrawing(true);
                  try {
                    await withdrawRaise(getSupabase()!, raise.id);
                    await queryClient.invalidateQueries({ queryKey: ["raises"] });
                    toast.success("Moved back to drafts", { description: "Make your changes and submit again." });
                    router.push(`/create-raise?edit=${raise.id}`);
                  } catch (e) {
                    toast.error("Couldn't withdraw", { description: raiseErrorMessage(e) });
                    setWithdrawing(false);
                  }
                }}
              >
                {withdrawing ? <Loader2 className="animate-spin" /> : <ArrowLeft />} Withdraw to edit
              </Button>
            )}
            {(!BACKEND || raise.status !== "pending") && raise.status !== "cancelled" && (
              <Button asChild variant="outline">
                <Link href={BACKEND && editable ? `/create-raise?edit=${raise.id}` : `/my-raises/${raise.id}/edit`}>
                  <Pencil /> {BACKEND && raise.status === "rejected" ? "Edit & resubmit" : "Edit"}
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/raises/${raise.slug}`}>
                <Eye /> {raise.status === "pending" ? "Preview" : "View"}
              </Link>
            </Button>
            {isLive && <ShareRaiseButton raise={shareable} variant="full" />}
          </>
        }
      />
      <div className="flex items-center gap-2">
        <RaiseStatusBadge status={raise.status} />
        {raise.status === "pending" && (
          <span className="text-xs text-muted-foreground">
            {BACKEND
              ? "Submitted for review. You'll get a notification when it's approved or if anything needs changing."
              : "Submitted for review · usually 1–2 business days (demo estimate)"}
          </span>
        )}
        {raise.status === "active" && BACKEND && (
          <span className="text-xs text-muted-foreground">Live and shareable · contributions opening soon</span>
        )}
      </div>
      {showCelebration && <RaiseLiveCelebration raise={shareable} onDismiss={dismissCelebration} />}
      {raise.status === "rejected" && rejectReason && (
        <div className="flex gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm" role="status">
          <Info className="size-5 shrink-0 text-destructive" />
          <p>
            <span className="font-medium">Changes needed before this Raise can go live.</span> {rejectReason}
          </p>
        </div>
      )}

      <Tabs defaultValue={params.get("tab") ?? "overview"}>
        <TabsList className="no-scrollbar max-w-full overflow-x-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="contributors">Contributors</TabsTrigger>
          <TabsTrigger value="updates">Updates</TabsTrigger>
          <TabsTrigger value="fulfilment">{COMMONPLACE_FULFILMENT ? "Fulfilment" : "Payout & proof"}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="Total raised" value={formatMoney(raise.raised, raise.currency)} icon={<Wallet />} />
            <MetricCard label="Funding target" value={formatMoney(raise.goal, raise.currency)} icon={<Target />}>
              <span className="text-sm font-semibold tabular">{pct}%</span>
            </MetricCard>
            <MetricCard label="Unique contributors" value={formatNumber(raise.contributors)} icon={<Users />} />
            <MetricCard label="Avg. contribution" value={formatMoney(avg, raise.currency)} icon={<TrendingUp />}>
              <span className="text-xs text-muted-foreground">{daysLeft(raise.deadline) ?? 0}d left</span>
            </MetricCard>
          </div>
          {BACKEND && isLive && <RaiseShareStats raiseId={raise.id} raise={shareable} />}
          {series.length === 0 ? (
            <Card className="p-10 text-center text-sm text-muted-foreground">
              {BACKEND && isLive
                ? "Contribution analytics appear here once contributions open."
                : BACKEND && raise.status === "pending"
                  ? "Once your Raise is approved you'll get a shareable link, and link visits will show here."
                  : "Analytics appear once your Raise is live and receives contributions."}
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader>
                  <div>
                    <CardTitle>Funding progress</CardTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">Cumulative amount vs target</p>
                  </div>
                </CardHeader>
                <CardContent>
                  <FundingAreaChart data={series} goal={raise.goal} currency={raise.currency} />
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div>
                    <CardTitle>Daily contributions</CardTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">Last 14 days</p>
                  </div>
                </CardHeader>
                <CardContent>
                  <DotChart
                    data={last14.map((p) => ({ label: formatDate(p.date, "d MMM"), value: p.amount }))}
                    rows={12}
                    color="var(--chart-3)"
                    highlightLast={1}
                    label="Daily contributions, last 14 days"
                    formatValue={(n) => formatMoney(n, raise.currency)}
                  />
                  <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
                    <span>{last14[0] && formatDate(last14[0].date, "d MMM")}</span>
                    <span>Today</span>
                  </div>
                  <dl className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-sm tabular">
                    <div>
                      <dt className="text-xs text-muted-foreground">14-day total</dt>
                      <dd className="font-semibold">
                        {formatMoney(
                          last14.reduce((a, p) => a + p.amount, 0),
                          raise.currency,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Best day</dt>
                      <dd className="font-semibold">
                        {formatMoney(Math.max(...series.map((p) => p.amount)), raise.currency)}
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </div>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Recent contributions</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {supporters.slice(0, 5).map((s) => (
                <div key={s.id} className="flex items-center gap-3 py-3 first:pt-0">
                  <Avatar src={s.contributorAvatar} name={s.contributorName} className="size-8" />
                  <p className="flex-1 text-sm">
                    <span className="font-medium">{s.contributorName}</span>{" "}
                    <span className="text-muted-foreground">· {relative(s.date)}</span>
                  </p>
                  <span className="text-sm font-semibold tabular">{formatMoney(s.amount, s.currency)}</span>
                </div>
              ))}
              {supporters.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">No contributions yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contributors">
          <DataTable
            rows={supporters}
            searchKeys={(r) => `${r.contributorName} ${r.message ?? ""}`}
            filters={{
              label: "Visibility",
              options: [
                { label: "Public", value: "public" },
                { label: "Anonymous", value: "anon" },
              ],
              get: (r) => (r.anonymous ? "anon" : "public"),
            }}
            empty="No contributors yet"
            mobileTitle={(r) => (
              <div className="flex items-center gap-2">
                <Avatar src={r.contributorAvatar} name={r.contributorName} className="size-7" />
                <span className="font-medium">{r.contributorName}</span>
              </div>
            )}
            toolbar={
              <Button variant="outline" size="sm" onClick={() => toast("CSV export is simulated")}>
                <Download /> Export
              </Button>
            }
            columns={[
              {
                key: "name",
                header: "Contributor",
                hideOnMobile: true,
                cell: (r) => (
                  <div className="flex items-center gap-2">
                    <Avatar src={r.contributorAvatar} name={r.contributorName} className="size-7" />
                    <span className="font-medium">{r.contributorName}</span>
                  </div>
                ),
                sortValue: (r) => r.contributorName,
              },
              {
                key: "amount",
                header: "Amount",
                cell: (r) => <span className="font-medium tabular">{formatMoney(r.amount, r.currency)}</span>,
                sortValue: (r) => r.amount,
              },
              {
                key: "date",
                header: "Date",
                cell: (r) => <span className="text-muted-foreground">{formatDate(r.date, "d MMM, HH:mm")}</span>,
                sortValue: (r) => r.date,
              },
              {
                key: "message",
                header: "Message",
                cell: (r) => <span className="line-clamp-1 text-muted-foreground">{r.message ?? "—"}</span>,
              },
            ]}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            {BACKEND
              ? "Contributions open soon. Supporters will appear here once payments are switched on."
              : "Showing recent demo contributors. Anonymous supporters are hidden publicly; organisers' visibility of names is a pending privacy decision."}
          </p>
        </TabsContent>

        <TabsContent value="updates" className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card className="p-6">
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold tracking-normal">
              <Megaphone className="size-4" /> Post an update
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Supporters get notified. Share progress, photos, wins and setbacks.
            </p>
            <form
              className="mt-5 space-y-4"
              noValidate
              onSubmit={handleSubmit(async (v) => {
                if (BACKEND) {
                  try {
                    const u = await postRaiseUpdate(getSupabase()!, raise.id, v.title, v.body);
                    setUpdates((list) => [u, ...list]);
                    reset({ title: "", body: "" });
                    toast.success("Update published", {
                      description: "Everyone who saved or supported this Raise has been notified.",
                    });
                    router.refresh();
                  } catch (e) {
                    toast.error("Couldn't publish the update", { description: raiseErrorMessage(e) });
                  }
                  return;
                }
                await new Promise((r) => setTimeout(r, 600));
                setUpdates((u) => [
                  { id: `u-${Date.now()}`, title: v.title, body: v.body, date: new Date().toISOString() },
                  ...u,
                ]);
                reset({ title: "", body: "" });
                toast.success("Update published (simulated)", {
                  description: `${formatNumber(raise.contributors)} supporters would be notified.`,
                });
              })}
            >
              <FormField id="u-title" label="Title" error={errors.title?.message}>
                <Input id="u-title" aria-invalid={!!errors.title} {...register("title")} />
              </FormField>
              <FormField id="u-body" label="Update" error={errors.body?.message}>
                <Textarea id="u-body" className="min-h-36" aria-invalid={!!errors.body} {...register("body")} />
              </FormField>
              <Button type="submit" disabled={isSubmitting || (BACKEND && !isLive)}>
                {isSubmitting && <Loader2 className="animate-spin" />} Publish update
              </Button>
              {BACKEND && !isLive && (
                <p className="text-xs text-muted-foreground">You can post updates once your Raise is live.</p>
              )}
            </form>
          </Card>
          <div>
            <h2 className="mb-3 text-sm font-semibold">Published ({updates.length})</h2>
            {updates.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                No updates yet. Raises with regular updates tend to keep supporters engaged.
              </p>
            ) : (
              <ul className="space-y-3">
                {updates.map((u) => (
                  <li key={u.id} className="rounded-2xl border bg-card p-5">
                    <time className="text-xs text-muted-foreground">{formatDate(u.date)}</time>
                    <h3 className="mt-1 font-sans font-semibold tracking-normal">{u.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{u.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="fulfilment" className="space-y-4">
          <DemoBanner>
            {COMMONPLACE_FULFILMENT
              ? "Commonplace assigns a verified vendor, pays them directly and tracks delivery. You confirm receipt — collected funds are never paid out to you. Vendor assignment and payments are simulated."
              : `When your Raise is funded, the money (minus fees) is paid out to your payout account. You must post proof — a receipt or photo of what you bought — within ${PROOF_DEADLINE_DAYS} days. ${BACKEND ? "Payments and payouts aren't switched on yet." : "Payments and payouts are simulated."}`}
          </DemoBanner>
          <div className="grid gap-4 md:grid-cols-3">
            <MetricCard label="Collected" value={formatMoney(raise.raised, raise.currency)} icon={<Wallet />} />
            <MetricCard label="Est. processing fees" value={formatMoney(estFees, raise.currency)} icon={<Info />} />
            <MetricCard
              tone="lime"
              label={COMMONPLACE_FULFILMENT ? "Available for procurement (est.)" : "Paid out to you (est.)"}
              value={formatMoney(raise.raised - estFees, raise.currency)}
              icon={<PackageCheck />}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            {COMMONPLACE_FULFILMENT ? (
              <Card className="p-6">
                <h2 className="font-sans text-base font-semibold tracking-normal">Fulfilment progress</h2>
                {fulfilment ? (
                  <FulfilmentTracker className="mt-5" fulfilment={fulfilment} />
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {raise.status === "active"
                      ? `Fulfilment starts once the target is reached${raise.fundingModel === "flexible" ? " or the approved partial outcome applies at the deadline" : ""}.`
                      : raise.status === "pending"
                        ? "Your Raise is in review. Specs and substitutions are confirmed at approval."
                        : "No fulfilment for this Raise."}
                  </p>
                )}
                {fulfilment?.stage === "delivered" && !confirmed && (
                  <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-success-soft p-4">
                    <p className="flex-1 text-sm">
                      The vendor marked your items delivered. Confirm once you&apos;ve received everything.
                    </p>
                    <Button
                      size="sm"
                      onClick={() => {
                        setConfirmed(true);
                        toast.success("Receipt confirmed — supporters notified (simulated)");
                      }}
                    >
                      <Check /> Confirm receipt
                    </Button>
                  </div>
                )}
              </Card>
            ) : (
              <Card className="space-y-5 p-6">
                {payout.stage === "collecting" ? (
                  <div>
                    <h2 className="font-sans text-base font-semibold tracking-normal">Payout & proof</h2>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {raise.status === "pending"
                        ? "Your Raise is in review. The need is confirmed at approval."
                        : raise.status === "active"
                          ? `Funds are paid out once the target is reached${raise.fundingModel === "flexible" ? " or at the deadline (flexible)" : ""}. Then you have ${PROOF_DEADLINE_DAYS} days to post proof of purchase.`
                          : "No payout for this Raise."}
                    </p>
                  </div>
                ) : (
                  <PayoutTracker raise={raise} audience="creator" className="border-0 p-0" />
                )}
                {needsProof && (
                  <div className="rounded-2xl border p-4 sm:p-5">
                    <h3 className="font-sans text-sm font-semibold tracking-normal">
                      {payout.stage === "flagged" ? "Post new proof" : "Post proof of purchase"}
                    </h3>
                    <p className="mt-1 mb-4 text-xs text-muted-foreground">
                      Shown publicly on your Raise so supporters can see what their money bought.
                    </p>
                    <ProofForm raiseId={raise.id} />
                  </div>
                )}
              </Card>
            )}
            <Card className="space-y-4 p-6">
              <div>
                <h2 className="font-sans text-sm font-semibold tracking-normal">Need (confirmed at approval)</h2>
                <p className="mt-1 text-sm text-muted-foreground">{raise.need.summary}</p>
              </div>
              {raise.need.substitutions && (
                <div>
                  <h3 className="text-xs font-medium text-muted-foreground">Accepted substitutions</h3>
                  <p className="mt-1 text-sm">{raise.need.substitutions}</p>
                </div>
              )}
              <div className="border-t pt-4">
                <h3 className="text-xs font-medium text-muted-foreground">Funding model</h3>
                <p className="mt-1 text-sm">
                  {raise.fundingModel === "fixed"
                    ? "Fixed target — refunded if not reached by the deadline."
                    : `Flexible — ${raise.flexibleOutcome ?? "approved partial outcome"}`}
                </p>
              </div>
            </Card>
          </div>
          {raise.status === "active" && (
            <Card className="p-6">
              <div className="flex flex-wrap items-center gap-3">
                <CalendarClock className="size-5 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-sans text-base font-semibold tracking-normal">Deadline</h2>
                  <p className="text-sm text-muted-foreground">
                    Ends {formatDate(raise.deadline)}.{" "}
                    {extension
                      ? extension.status === "pending"
                        ? `Extension to ${formatDate(extension.newDeadline)} is awaiting platform approval.`
                        : `Extension ${extension.status}.`
                      : "You can extend once, by up to 7 days. Extensions need platform approval and are announced to supporters."}
                  </p>
                </div>
                {!extension && (
                  <ExtensionRequest
                    deadline={raise.deadline}
                    onSubmit={async (newDeadline, reason) => {
                      if (BACKEND) {
                        try {
                          await requestRaiseExtension(getSupabase()!, raise.id, newDeadline, reason);
                        } catch (e) {
                          toast.error("Couldn't request the extension", { description: raiseErrorMessage(e) });
                          return false;
                        }
                      }
                      setExtension({ newDeadline, reason, status: "pending" });
                      toast.success(
                        BACKEND
                          ? "Extension requested — you'll be notified when Commonplace decides"
                          : "Extension requested — Commonplace will review it (simulated)",
                      );
                      return true;
                    }}
                  />
                )}
              </div>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Transaction history</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                rows={supporters}
                pageSize={6}
                columns={[
                  {
                    key: "id",
                    header: "Reference",
                    cell: (r) => <span className="font-mono text-xs">{r.id.toUpperCase()}</span>,
                  },
                  {
                    key: "date",
                    header: "Date",
                    cell: (r) => formatDate(r.date, "d MMM yyyy"),
                    sortValue: (r) => r.date,
                  },
                  {
                    key: "gross",
                    header: "Gross",
                    cell: (r) => <span className="tabular">{formatMoney(r.amount, r.currency, { cents: true })}</span>,
                    sortValue: (r) => r.amount,
                  },
                  {
                    key: "fee",
                    header: "Est. fee",
                    cell: (r) => (
                      <span className="text-muted-foreground tabular">
                        −{formatMoney(calculateFees(r.amount, false).processing, r.currency, { cents: true })}
                      </span>
                    ),
                  },
                  { key: "status", header: "Status", cell: () => <StatusPill value="succeeded" /> },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ExtensionRequest({
  deadline,
  onSubmit,
}: {
  deadline: string;
  onSubmit: (newDeadline: string, reason: string) => Promise<boolean> | boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const min = new Date(+new Date(deadline) + 864e5).toISOString().slice(0, 10);
  // One extension per Raise, at most 7 days (docs/decisions.md).
  const max = new Date(+new Date(deadline) + 7 * 864e5).toISOString().slice(0, 10);
  const [date, setDate] = useState(min);
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Request extension
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Request a deadline extension"
        description="You can extend once, by up to 7 days. Commonplace reviews every request; if approved, supporters are told about the new date."
      >
        <div className="space-y-4">
          <FormField id="ext-date" label="New deadline">
            <Input
              id="ext-date"
              type="date"
              min={min}
              max={max}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>
          <FormField
            id="ext-reason"
            label="Reason"
            hint="At least 20 characters"
            error={reason && reason.trim().length < 20 ? "A bit more detail, please" : undefined}
          >
            <Textarea id="ext-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <Button
            className="w-full"
            disabled={reason.trim().length < 20 || !date || date < min || date > max || busy}
            onClick={async () => {
              setBusy(true);
              const ok = await onSubmit(date, reason.trim());
              setBusy(false);
              if (ok) setOpen(false);
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Submit request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
