"use client";
/**
 * Admin console screens on real data (Supabase). Used when BACKEND is on; the demo keeps the mock screens in
 * admin-tables.tsx / admin-overview.tsx. Everything here reads through RLS or admin-only RPCs
 * (supabase/migrations/0006_admin_support.sql), so a non-admin gets nothing even if they reach the page.
 */
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  ClipboardCheck,
  Flag,
  HandCoins,
  LifeBuoy,
  Loader2,
  Rocket,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/headers";
import { MetricCard } from "@/components/shared/metric-card";
import { DotChart } from "@/components/shared/dot-chart";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { RaiseStatusBadge, StatusPill } from "@/components/shared/status-badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/input";
import { getSupabase } from "@/lib/supabase/client";
import {
  adminErrorMessage,
  describeAction,
  fetchAdminMetrics,
  fetchAdminReports,
  fetchAdminUser,
  fetchAdminUsers,
  fetchAllTickets,
  fetchAuditLog,
  fetchTicket,
  replyToTicket,
  setTicketStatus,
  setUserStatus,
  setUserVerification,
  ticketCategoryLabel,
  ticketRef,
  updateReport,
  type AdminReport,
  type AdminUser,
  type ReportStatus,
} from "@/lib/backend/admin";
import { fetchAdminRaises, fetchRaisesByCreator } from "@/lib/backend/raises";
import { LiveContactMessages, useContactMessages } from "./admin-contact-live";
import { getCategory } from "@/mocks/categories";
import { useSession } from "@/stores/session-store";
import { formatDate, formatMoney, formatNumber, relative } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { NewTabLink } from "@/components/shared/new-tab-link";
import { AdminUserStars } from "./admin-stars-live";

const sb = () => getSupabase()!;

/* ───────────── Shared bits ───────────── */

function Loading({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-40 w-full" />
      ))}
    </div>
  );
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return <ErrorState description={adminErrorMessage(error)} onRetry={onRetry} />;
}

/** Placeholder for console areas whose data arrives in a later phase (payments, payouts, institutions). */
export function NotLiveYet({ title, description, phase }: { title: string; description: string; phase: string }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />
      <EmptyState
        title={`Arrives with ${phase}`}
        description="Nothing to show yet: there's no real data for this area."
      />
    </div>
  );
}

/* ───────────── Hooks ───────────── */

export function useAdminMetrics(days = 30) {
  return useQuery({
    queryKey: ["admin", "metrics", days],
    queryFn: () => fetchAdminMetrics(sb(), days),
    staleTime: 30_000,
  });
}
const useAdminUsers = () => useQuery({ queryKey: ["admin", "users"], queryFn: () => fetchAdminUsers(sb()) });
const useAdminReports = () => useQuery({ queryKey: ["admin", "reports"], queryFn: () => fetchAdminReports(sb()) });

function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["admin"] });
    void qc.invalidateQueries({ queryKey: ["raises", "admin-queue"] });
  };
}

/* ───────────── Overview ───────────── */

export function LiveAdminOverview() {
  const metrics = useAdminMetrics(30);
  const queue = useQuery({
    queryKey: ["admin", "overview-queue"],
    queryFn: async () => (await fetchAdminRaises(sb())).filter((r) => r.status === "pending"),
  });
  const audit = useQuery({ queryKey: ["admin", "audit", 6], queryFn: () => fetchAuditLog(sb(), 6) });
  const reports = useAdminReports();

  if (metrics.isPending) return <Loading rows={3} />;
  if (metrics.isError) return <LoadError error={metrics.error} onRetry={() => metrics.refetch()} />;
  const { totals: t, daily } = metrics.data;
  const openReports = (reports.data ?? []).filter((r) => r.status === "open" || r.status === "investigating");
  const pending = queue.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Platform overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Live data · last 30 days</p>
        </div>
        <Button asChild variant="lime">
          <Link href="/admin/raises">
            <ClipboardCheck /> Review queue ({t.raises_pending})
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Members" value={formatNumber(t.members)} icon={<Users />}>
          <span className="text-xs opacity-70">+{t.members_new_7d} in the last 7 days</span>
        </MetricCard>
        <MetricCard label="Live Raises" value={String(t.raises_live)} icon={<Rocket />}>
          <span className="text-xs opacity-70">{t.raises_completed} completed</span>
        </MetricCard>
        <MetricCard
          label="Raised · USD"
          value={formatMoney(t.raised_usd_minor / 100, "USD", { compact: true })}
          icon={<HandCoins />}
        >
          <span className="text-xs opacity-70">Contributions open with payments (Phase 4)</span>
        </MetricCard>
        <MetricCard
          tone={t.open_reports ? "lime" : "default"}
          label="Open reports"
          value={String(t.open_reports)}
          icon={<Flag />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>New members per day</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">Last 30 days</p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium tabular">
              {formatNumber(daily.reduce((a, d) => a + d.signups, 0))}
            </span>
          </CardHeader>
          <CardContent>
            <DotChart
              data={daily.map((d) => ({ label: formatDate(d.day, "d MMM"), value: d.signups }))}
              rows={10}
              color="var(--chart-3)"
              highlightLast={1}
              label="New members per day"
              formatValue={(n) => formatNumber(n)}
            />
            <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
              <span>{daily[0] && formatDate(daily[0].day, "d MMM")}</span>
              <span>Today</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { l: "Raises awaiting review", n: t.raises_pending, href: "/admin/raises", I: ClipboardCheck },
              { l: "Extension requests", n: t.extensions_pending, href: "/admin/extensions", I: CalendarClock },
              { l: "Open reports", n: t.open_reports, href: "/admin/reports", I: Flag },
              { l: "Listing reports", n: t.open_listing_reports, href: "/admin/opportunities", I: Flag },
              { l: "Open support tickets", n: t.open_tickets, href: "/admin/support", I: LifeBuoy },
            ].map(({ l, n, href, I }) => (
              <Link key={l} href={href} className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-secondary">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary">
                  <I className="size-4" />
                </span>
                <span className="flex-1 text-sm">{l}</span>
                <span className="rounded-full bg-secondary px-2 text-sm font-semibold tabular">{n}</span>
                <ArrowUpRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Review queue</CardTitle>
            <Link href="/admin/raises" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Open
            </Link>
          </CardHeader>
          <CardContent className="divide-y">
            {pending.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Queue is clear.</p>}
            {pending.slice(0, 5).map((r) => (
              <Link key={r.id} href={`/admin/raises/${r.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {r.creator.name} · submitted {relative(r.submittedAt ?? r.createdAt)}
                  </span>
                </span>
                <RaiseStatusBadge status="pending" />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent admin activity</CardTitle>
            <Link href="/admin/audit-log" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Audit log
            </Link>
          </CardHeader>
          <CardContent className="divide-y">
            {(audit.data ?? []).length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">No admin actions yet.</p>
            )}
            {(audit.data ?? []).map((l) => (
              <div key={l.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{l.actorName}</span>{" "}
                  <span className="text-muted-foreground">{describeAction(l.action).toLowerCase()}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{relative(l.created_at)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Open reports</CardTitle>
          <Link href="/admin/reports" className="text-xs font-medium text-muted-foreground hover:text-foreground">
            All reports
          </Link>
        </CardHeader>
        <CardContent className="divide-y">
          {openReports.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">No open reports.</p>
          )}
          {openReports.slice(0, 6).map((r) => (
            <Link key={r.id} href="/admin/reports" className="flex items-center gap-3 py-3">
              <span className="text-xs text-muted-foreground capitalize">{r.target_type}</span>
              <span className="min-w-0 flex-1 truncate text-sm">
                <span className="font-medium">{r.reason}</span>{" "}
                <span className="text-muted-foreground">· {r.targetLabel}</span>
              </span>
              <StatusPill value={r.status} />
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ───────────── Users & verification ───────────── */

export function LiveUsersTable({ verificationOnly }: { verificationOnly?: boolean }) {
  const q = useAdminUsers();
  const invalidate = useInvalidateAdmin();
  if (q.isPending) return <Loading />;
  if (q.isError) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  const rows = verificationOnly ? q.data.filter((u) => u.verification !== "verified") : q.data;

  const verify = async (u: AdminUser, ok: boolean, reason?: string) => {
    try {
      await setUserVerification(sb(), u.id, ok, reason);
      toast.success(ok ? `${u.name} is verified` : "Verification declined", { description: "They've been notified." });
      invalidate();
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={verificationOnly ? "Verification" : "Users"}
        description={
          verificationOnly
            ? "Members without a verified identity. Until the ID-check provider is connected (Phase 7), verify only after checking documents outside the app."
            : "Search, review and moderate member accounts."
        }
      />
      <DataTable
        rows={rows}
        empty={verificationOnly ? "Everyone is verified." : "No members yet."}
        searchKeys={(u) => `${u.name} ${u.username ?? ""} ${u.email} ${u.country}`}
        filters={
          verificationOnly
            ? {
                label: "Verification",
                options: [
                  { label: "Pending", value: "pending" },
                  { label: "Unverified", value: "unverified" },
                ],
                get: (u) => u.verification,
              }
            : {
                label: "Status",
                options: [
                  { label: "Active", value: "active" },
                  { label: "Restricted", value: "restricted" },
                  { label: "Suspended", value: "suspended" },
                ],
                get: (u) => u.status,
              }
        }
        mobileTitle={(u) => (
          <Link href={`/admin/users/${u.id}`} className="flex items-center gap-2 font-medium">
            <Avatar src={u.avatar_url ?? ""} name={u.name} className="size-7" />
            {u.name || "Unnamed"}
          </Link>
        )}
        columns={[
          {
            key: "name",
            header: "User",
            hideOnMobile: true,
            cell: (u) => (
              <Link href={`/admin/users/${u.id}`} className="flex items-center gap-2.5 hover:underline">
                <Avatar src={u.avatar_url ?? ""} name={u.name} className="size-8" />
                <span className="min-w-0">
                  <span className="block font-medium">
                    {u.name || "Unnamed"}
                    {u.role === "admin" && <span className="ml-1.5 text-xs text-muted-foreground">admin</span>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                </span>
              </Link>
            ),
            sortValue: (u) => u.name,
          },
          { key: "country", header: "Country", cell: (u) => u.country || "—", sortValue: (u) => u.country },
          {
            key: "joined",
            header: "Joined",
            cell: (u) => <span className="text-muted-foreground">{formatDate(u.created_at)}</span>,
            sortValue: (u) => u.created_at,
          },
          { key: "verification", header: "Verification", cell: (u) => <StatusPill value={u.verification} /> },
          { key: "status", header: "Status", cell: (u) => <StatusPill value={u.status} /> },
          {
            key: "actions",
            header: "",
            cell: (u) =>
              verificationOnly ? (
                <div className="flex gap-1">
                  <ConfirmDialog
                    title={`Verify ${u.name}?`}
                    description="Marks their identity as verified (a badge shows on their profile) and notifies them. Recorded in the audit log."
                    confirmLabel="Verify"
                    trigger={
                      <Button size="sm" variant="outline">
                        <ShieldCheck /> Verify
                      </Button>
                    }
                    onConfirm={() => verify(u, true)}
                  />
                  {u.verification === "pending" && (
                    <ConfirmDialog
                      destructive
                      requireReason
                      title="Decline verification?"
                      description="They'll be told why and can submit again."
                      confirmLabel="Decline"
                      trigger={
                        <Button size="sm" variant="ghost">
                          Decline
                        </Button>
                      }
                      onConfirm={(r) => verify(u, false, r)}
                    />
                  )}
                </div>
              ) : (
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/admin/users/${u.id}`}>View</Link>
                </Button>
              ),
          },
        ]}
      />
    </div>
  );
}

export function LiveUserModeration({ user }: { user: AdminUser }) {
  const me = useSession((s) => s.user?.id);
  const invalidate = useInvalidateAdmin();
  const change = async (status: AdminUser["status"], reason: string, done: string) => {
    try {
      await setUserStatus(sb(), user.id, status, reason);
      toast.success(done, { description: "They've been notified. Recorded in the audit log." });
      invalidate();
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };
  if (user.id === me) return <StatusPill value={user.status} />;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusPill value={user.status} />
      {user.status !== "active" && (
        <ConfirmDialog
          title={`Reinstate ${user.name}?`}
          description="Restores full access."
          confirmLabel="Reinstate"
          requireReason
          trigger={
            <Button variant="outline" size="sm">
              Reinstate
            </Button>
          }
          onConfirm={(r) => change("active", r, "Reinstated")}
        />
      )}
      {user.status === "active" && (
        <ConfirmDialog
          title={`Restrict ${user.name}?`}
          description="They can still sign in and read, but can't post, comment, follow, report or create Raises."
          confirmLabel="Restrict"
          requireReason
          trigger={
            <Button variant="outline" size="sm">
              Restrict
            </Button>
          }
          onConfirm={(r) => change("restricted", r, "Restricted")}
        />
      )}
      {user.status !== "suspended" && (
        <ConfirmDialog
          destructive
          title={`Suspend ${user.name}?`}
          description="Same limits as restricted, marked as a suspension. Use for serious or repeated abuse."
          confirmLabel="Suspend"
          requireReason
          trigger={
            <Button variant="ghost" size="sm" className="text-destructive">
              Suspend
            </Button>
          }
          onConfirm={(r) => change("suspended", r, "Suspended")}
        />
      )}
    </div>
  );
}

export function LiveUserDetail({ id }: { id: string }) {
  const user = useQuery({ queryKey: ["admin", "user", id], queryFn: () => fetchAdminUser(sb(), id) });
  const raises = useQuery({
    queryKey: ["admin", "user-raises", id],
    queryFn: () => fetchRaisesByCreator(sb(), id, true),
  });
  const reports = useQuery({
    queryKey: ["admin", "user-reports", id],
    queryFn: () => fetchAdminReports(sb(), { profileId: id }),
  });
  if (user.isPending) return <Loading />;
  if (user.isError) return <LoadError error={user.error} onRetry={() => user.refetch()} />;
  const u = user.data;
  if (!u) return <EmptyState title="User not found" description="The account may have been deleted." />;
  const theirRaises = (raises.data ?? []).filter((r) => r.status !== "draft");
  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Users
      </Link>
      <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar src={u.avatar_url ?? ""} name={u.name} className="size-20" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold">{u.name || "Unnamed"}</h1>
          <p className="text-sm break-words text-muted-foreground">
            {u.username ? `@${u.username} · ` : ""}
            {u.email} · {u.country || "No country"} · joined {formatDate(u.created_at)}
            {u.last_sign_in_at ? ` · last sign-in ${relative(u.last_sign_in_at)}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusPill value={u.verification} />
            {u.role === "admin" && <StatusPill value="admin" />}
            {!u.onboarded && <StatusPill value="onboarding" />}
            {u.username && (
              <Button asChild size="sm" variant="ghost">
                <NewTabLink href={`/u/${u.username}`}>
                  Public profile <ArrowUpRight />
                </NewTabLink>
              </Button>
            )}
          </div>
        </div>
        <LiveUserModeration user={u} />
      </Card>
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Raises submitted" value={String(u.raises_count)} />
        <MetricCard label="Posts" value={String(u.posts_count)} />
        <MetricCard label="Open reports against them" value={String(u.open_reports)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Raises ({theirRaises.length})</h2>
          {theirRaises.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Raises.</p>
          ) : (
            <ul className="divide-y">
              {theirRaises.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/admin/raises/${r.id}`}
                    className="flex items-center gap-3 py-2.5 text-sm hover:opacity-80"
                  >
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <span className="text-muted-foreground tabular">{formatMoney(r.raised, r.currency)}</span>
                    <RaiseStatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Reports against this user ({reports.data?.length ?? 0})</h2>
          {(reports.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="divide-y">
              {reports.data!.map((r) => (
                <li key={r.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{r.reason}</span>
                    <StatusPill value={r.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    by {r.reporter} · {relative(r.created_at)}
                    {r.details ? ` · “${r.details}”` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <AdminUserStars userId={u.id} />
    </div>
  );
}

/* ───────────── Reports ───────────── */

const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Open",
  investigating: "Investigating",
  actioned: "Actioned",
  dismissed: "Dismissed",
};

export function LiveReportsTable() {
  const q = useAdminReports();
  const invalidate = useInvalidateAdmin();
  const [busy, setBusy] = useState<string | null>(null);
  if (q.isPending) return <Loading />;
  if (q.isError) return <LoadError error={q.error} onRetry={() => q.refetch()} />;

  const move = async (r: AdminReport, status: ReportStatus, note?: string) => {
    setBusy(r.id);
    try {
      await updateReport(sb(), r.id, status, note);
      toast.success(`Report ${REPORT_STATUS_LABEL[status].toLowerCase()}`);
      invalidate();
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Reports from members about posts, comments, profiles and Raises. Listing reports live under Opportunities."
      />
      <DataTable
        rows={q.data}
        empty="No reports yet."
        searchKeys={(r) => `${r.targetLabel} ${r.reason} ${r.reporter} ${r.details ?? ""}`}
        filters={{
          label: "Status",
          options: (Object.keys(REPORT_STATUS_LABEL) as ReportStatus[]).map((s) => ({
            label: REPORT_STATUS_LABEL[s],
            value: s,
          })),
          get: (r) => r.status,
        }}
        mobileTitle={(r) => <span className="font-medium">{r.reason}</span>}
        columns={[
          {
            key: "target",
            header: "Reported",
            cell: (r) => (
              <span className="block max-w-[260px]">
                <span className="text-xs text-muted-foreground capitalize">{r.target_type}: </span>
                {r.targetHref ? (
                  <Link href={r.targetHref} className="hover:underline">
                    {r.targetLabel}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{r.targetLabel}</span>
                )}
              </span>
            ),
          },
          {
            key: "reason",
            header: "Reason",
            hideOnMobile: true,
            cell: (r) => (
              <span className="block max-w-[220px]">
                <span className="font-medium">{r.reason}</span>
                {r.details && <span className="block truncate text-xs text-muted-foreground">{r.details}</span>}
              </span>
            ),
          },
          { key: "by", header: "Reporter", cell: (r) => <span className="text-muted-foreground">{r.reporter}</span> },
          {
            key: "date",
            header: "Reported",
            cell: (r) => <span className="text-muted-foreground">{relative(r.created_at)}</span>,
            sortValue: (r) => r.created_at,
          },
          {
            key: "status",
            header: "Status",
            cell: (r) => (
              <span title={r.resolution ?? undefined}>
                <StatusPill value={r.status} />
              </span>
            ),
          },
          {
            key: "actions",
            header: "",
            cell: (r) =>
              r.status === "open" || r.status === "investigating" ? (
                <div className="flex gap-1">
                  {r.status === "open" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === r.id}
                      onClick={() => move(r, "investigating")}
                    >
                      {busy === r.id && <Loader2 className="animate-spin" />} Investigate
                    </Button>
                  )}
                  <ConfirmDialog
                    requireReason
                    reasonLabel="What did you do? (recorded in the audit log)"
                    title="Mark as actioned?"
                    description="Use when you removed content, restricted the account, or asked the creator to fix something."
                    confirmLabel="Actioned"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Action
                      </Button>
                    }
                    onConfirm={(note) => move(r, "actioned", note)}
                  />
                  <ConfirmDialog
                    requireReason
                    reasonLabel="Why dismiss? (recorded in the audit log)"
                    title="Dismiss report?"
                    description="Nothing breaks the rules."
                    confirmLabel="Dismiss"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Dismiss
                      </Button>
                    }
                    onConfirm={(note) => move(r, "dismissed", note)}
                  />
                </div>
              ) : null,
          },
        ]}
      />
    </div>
  );
}

/* ───────────── Audit log ───────────── */

export function LiveAuditLog() {
  const q = useQuery({ queryKey: ["admin", "audit", 500], queryFn: () => fetchAuditLog(sb(), 500) });
  if (q.isPending) return <Loading />;
  if (q.isError) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  const rows = q.data.map((r) => ({ ...r, id: String(r.id) }));
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Every administrative action, newest first. Last 500 entries." />
      <DataTable
        rows={rows}
        pageSize={15}
        empty="No admin actions yet."
        searchKeys={(l) => `${l.actorName} ${l.action} ${l.target_type} ${l.target_id} ${l.reason ?? ""}`}
        columns={[
          {
            key: "date",
            header: "When",
            cell: (l) => (
              <span className="text-muted-foreground tabular">{formatDate(l.created_at, "d MMM yyyy, HH:mm")}</span>
            ),
            sortValue: (l) => l.created_at,
          },
          { key: "actor", header: "Actor", cell: (l) => <span className="font-medium">{l.actorName}</span> },
          { key: "action", header: "Action", cell: (l) => describeAction(l.action) },
          {
            key: "target",
            header: "Target",
            hideOnMobile: true,
            cell: (l) => <AuditTarget type={l.target_type} id={l.target_id} />,
          },
          {
            key: "reason",
            header: "Reason",
            hideOnMobile: true,
            cell: (l) => <span className="line-clamp-2 max-w-[260px] text-muted-foreground">{l.reason ?? "—"}</span>,
          },
        ]}
      />
    </div>
  );
}

function AuditTarget({ type, id }: { type: string; id: string }) {
  const href =
    type === "raise"
      ? `/admin/raises/${id}`
      : type === "user"
        ? `/admin/users/${id}`
        : type === "support_ticket"
          ? `/admin/support/${id}`
          : null;
  const label = `${type.replace("_", " ")} ${id.slice(0, 8)}`;
  return href ? (
    <Link href={href} className="font-mono text-xs hover:underline">
      {label}
    </Link>
  ) : (
    <span className="font-mono text-xs text-muted-foreground">{label}</span>
  );
}

/* ───────────── Analytics ───────────── */

export function LiveAnalytics() {
  const q = useAdminMetrics(90);
  if (q.isPending) return <Loading rows={3} />;
  if (q.isError) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  const { totals: t, daily, by_category, by_country } = q.data;
  const ended = t.raises_completed + t.raises_unsuccessful;
  const successRate = ended ? Math.round((t.raises_completed / ended) * 100) : null;
  const maxCat = Math.max(1, ...by_category.map((c) => c.raises));
  const weekly = Array.from({ length: Math.ceil(daily.length / 7) }, (_, i) => daily.slice(i * 7, i * 7 + 7)).map(
    (w) => ({
      label: w[0] ? formatDate(w[0].day, "d MMM") : "",
      signups: w.reduce((a, d) => a + d.signups, 0),
      posts: w.reduce((a, d) => a + d.posts, 0),
      raises: w.reduce((a, d) => a + d.raises, 0),
    }),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform analytics"
        description="Live counts from the database, last 90 days. Money totals arrive with payments (Phase 4)."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Members" value={formatNumber(t.members)} icon={<Users />} />
        <MetricCard label="Posts" value={formatNumber(t.posts)}>
          <span className="text-xs opacity-70">{t.posts_7d} in the last 7 days</span>
        </MetricCard>
        <MetricCard label="Success rate (ended Raises)" value={successRate === null ? "—" : `${successRate}%`} />
        <MetricCard label="Avg. % funded" value={`${t.avg_funded_pct}%`} icon={<BadgeCheck />} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {(
          [
            ["signups", "New members per week", "var(--chart-3)"],
            ["posts", "Posts per week", "var(--chart-2)"],
            ["raises", "Raises submitted per week", "var(--chart-1)"],
          ] as const
        ).map(([key, title, color]) => (
          <Card key={key}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium tabular">
                {formatNumber(weekly.reduce((a, w) => a + w[key], 0))}
              </span>
            </CardHeader>
            <CardContent>
              <DotChart
                data={weekly.map((w) => ({ label: `Week of ${w.label}`, value: w[key] }))}
                rows={8}
                color={color}
                highlightLast={1}
                label={title}
                formatValue={(n) => formatNumber(n)}
              />
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardHeader>
            <CardTitle>Public Raises by category</CardTitle>
          </CardHeader>
          <CardContent>
            {by_category.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No public Raises yet.</p>
            ) : (
              <ul className="space-y-3">
                {by_category.map((c) => (
                  <li key={c.slug} className="grid grid-cols-[120px_1fr_40px] items-center gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{getCategory(c.slug)?.name ?? c.slug}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-secondary">
                      <span
                        className="block h-full rounded-full bg-chart-2"
                        style={{ width: `${(c.raises / maxCat) * 100}%` }}
                      />
                    </span>
                    <span className="text-right font-medium tabular">{c.raises}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Members by country</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {by_country.map((c) => (
              <span key={c.country} className="rounded-full bg-secondary px-3 py-1.5 text-sm">
                {c.country} <span className="font-semibold tabular">{c.members}</span>
              </span>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ───────────── Support (admin) ───────────── */

export function LiveSupportTable() {
  const q = useQuery({ queryKey: ["admin", "tickets"], queryFn: () => fetchAllTickets(sb()) });
  const contact = useContactMessages();
  const [tab, setTab] = useState<"tickets" | "contact">("tickets");
  if (q.isPending) return <Loading />;
  if (q.isError) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-6">
      <PageHeader title="Support" description="Member tickets and messages from the public contact form." />
      <SupportTabs
        tab={tab}
        setTab={setTab}
        tickets={q.data.filter((t) => t.status === "open").length}
        fresh={contact.data?.filter((m) => m.status === "new").length ?? 0}
      />
      {tab === "contact" ? (
        <LiveContactMessages />
      ) : (
        <DataTable
          rows={q.data}
          empty="No tickets yet."
          searchKeys={(t) => `${ticketRef(t)} ${t.subject} ${t.requester?.name ?? ""}`}
          filters={{
            label: "Status",
            options: [
              { label: "Needs reply", value: "open" },
              { label: "Awaiting member", value: "awaiting_reply" },
              { label: "Resolved", value: "resolved" },
            ],
            get: (t) => t.status,
          }}
          mobileTitle={(t) => (
            <Link href={`/admin/support/${t.id}`} className="font-medium">
              {t.subject}
            </Link>
          )}
          columns={[
            { key: "ref", header: "ID", cell: (t) => <span className="font-mono text-xs">{ticketRef(t)}</span> },
            {
              key: "subject",
              header: "Subject",
              hideOnMobile: true,
              cell: (t) => (
                <Link href={`/admin/support/${t.id}`} className="font-medium hover:underline">
                  {t.subject}
                </Link>
              ),
            },
            { key: "req", header: "Member", cell: (t) => t.requester?.name ?? "Deleted account" },
            {
              key: "cat",
              header: "Category",
              cell: (t) => <span className="text-muted-foreground">{ticketCategoryLabel(t.category)}</span>,
            },
            {
              key: "last",
              header: "Last activity",
              cell: (t) => <span className="text-muted-foreground">{relative(t.last_message_at)}</span>,
              sortValue: (t) => t.last_message_at,
            },
            { key: "status", header: "Status", cell: (t) => <StatusPill value={t.status} /> },
            { key: "msgs", header: "Messages", cell: (t) => <span className="tabular">{t.message_count}</span> },
          ]}
        />
      )}
    </div>
  );
}

function SupportTabs({
  tab,
  setTab,
  tickets,
  fresh,
}: {
  tab: "tickets" | "contact";
  setTab: (t: "tickets" | "contact") => void;
  tickets: number;
  fresh: number;
}) {
  return (
    <div className="flex gap-2" role="group" aria-label="Show">
      {(
        [
          ["tickets", `Tickets${tickets ? ` · ${tickets}` : ""}`],
          ["contact", `Contact form${fresh ? ` · ${fresh}` : ""}`],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={tab === id}
          onClick={() => setTab(id)}
          className={cn(
            "h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium",
            tab === id ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/* ───────────── Ticket thread (members and admins) ───────────── */

export function TicketThread({ id, staffView }: { id: string; staffView?: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["ticket", id], queryFn: () => fetchTicket(sb(), id) });
  const [text, setText] = useState("");
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["ticket", id] });
    void qc.invalidateQueries({ queryKey: ["tickets"] });
    void qc.invalidateQueries({ queryKey: ["admin"] });
    void qc.invalidateQueries({ queryKey: ["raises", "admin-queue"] });
  };
  const reply = useMutation({
    mutationFn: () => replyToTicket(sb(), id, text),
    onSuccess: () => {
      setText("");
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const status = useMutation({
    mutationFn: (st: "open" | "resolved") => setTicketStatus(sb(), id, st),
    onSuccess: (_d, st) => {
      toast.success(st === "resolved" ? "Ticket resolved" : "Ticket reopened");
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const back = staffView ? "/admin/support" : "/support";
  if (q.isPending) return <Loading rows={1} />;
  if (q.isError) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <EmptyState title="Ticket not found" description="It may belong to another account." />;
  const { ticket: t, messages } = q.data;
  const mine = (fromStaff: boolean) => (staffView ? fromStaff : !fromStaff);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Support
      </Link>
      <PageHeader
        title={t.subject}
        description={`${ticketRef(t)} · ${ticketCategoryLabel(t.category)} · opened ${formatDate(t.created_at)}${
          staffView && t.requester ? ` · ${t.requester.name}` : ""
        }`}
        actions={
          <div className="flex items-center gap-2">
            <StatusPill value={t.status} />
            {t.status !== "resolved" ? (
              <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate("resolved")}>
                Mark resolved
              </Button>
            ) : (
              <Button size="sm" variant="ghost" disabled={status.isPending} onClick={() => status.mutate("open")}>
                Reopen
              </Button>
            )}
          </div>
        }
      />
      {staffView && t.requester && (
        <p className="text-sm text-muted-foreground">
          From{" "}
          <Link href={`/admin/users/${t.requester_id}`} className="font-medium text-foreground hover:underline">
            {t.requester.name}
          </Link>
          {t.requester.username ? ` (@${t.requester.username})` : ""}
        </p>
      )}
      <ol className="space-y-3">
        {messages.map((m) => (
          <li
            key={m.id}
            className={cn(
              "max-w-[85%] rounded-3xl p-4 text-sm whitespace-pre-wrap",
              mine(m.from_staff)
                ? "ml-auto rounded-br-lg bg-primary text-primary-foreground"
                : "rounded-bl-lg border bg-card",
            )}
          >
            <p className={cn("mb-1 text-xs", mine(m.from_staff) ? "opacity-70" : "text-muted-foreground")}>
              {m.from_staff ? "Commonplace Support" : staffView ? (t.requester?.name ?? "Member") : "You"} ·{" "}
              {formatDate(m.created_at, "d MMM, HH:mm")}
            </p>
            {m.body}
          </li>
        ))}
      </ol>
      <form
        className="flex items-end gap-2 rounded-3xl border bg-card p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) reply.mutate();
        }}
      >
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.status === "resolved" ? "Reply to reopen this ticket…" : "Write a reply…"}
          className="min-h-12 border-0 focus:ring-0"
          aria-label="Reply"
          maxLength={4000}
        />
        <Button type="submit" disabled={!text.trim() || reply.isPending}>
          {reply.isPending && <Loader2 className="animate-spin" />} Send
        </Button>
      </form>
      {staffView && (
        <p className="text-xs text-muted-foreground">The member is notified when you reply or resolve the ticket.</p>
      )}
    </div>
  );
}
