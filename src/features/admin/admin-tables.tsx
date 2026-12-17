"use client";
import Link from "next/link";
import { Check, Eye, X, Ban, ShieldCheck, RotateCcw, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RaiseStatusBadge, StatusPill, ContributionStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { PageHeader } from "@/components/shared/headers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { raises } from "@/mocks/raises";
import { users } from "@/mocks/users";
import { getCreator } from "@/mocks/creators";
import { getCategory } from "@/mocks/categories";
import { platformTransactions } from "@/mocks/contributions";
import { reports, disputes, tickets } from "@/mocks/admin";
import { useAdmin } from "@/stores/admin-store";
import { formatDate, formatMoney, percent, relative } from "@/lib/formatters";
import type { RaiseStatus } from "@/types";

export function AdminRaisesTable() {
  const { overrides, act } = useAdmin();
  const rows = raises.map((r) => ({
    ...r,
    status: (overrides[r.id] ?? r.status) as RaiseStatus,
    creator: getCreator(r.creatorId)!,
  }));
  return (
    <div className="space-y-6">
      <PageHeader title="Raise management" description="Review submissions and moderate live Raises." />
      <DataTable
        rows={rows}
        searchKeys={(r) => `${r.title} ${r.creator.name}`}
        filters={{
          label: "Status",
          options: [
            { label: "In review", value: "pending" },
            { label: "Live", value: "active" },
            { label: "Funded", value: "completed" },
            { label: "Refunded (target missed)", value: "unsuccessful" },
            { label: "Cancelled", value: "cancelled" },
            { label: "Draft", value: "draft" },
            { label: "Rejected", value: "rejected" },
          ],
          get: (r) => r.status,
        }}
        mobileTitle={(r) => (
          <Link href={`/admin/raises/${r.id}`} className="font-medium">
            {r.title}
          </Link>
        )}
        columns={[
          {
            key: "title",
            header: "Raise",
            hideOnMobile: true,
            cell: (r) => (
              <Link href={`/admin/raises/${r.id}`} className="block max-w-[280px] truncate font-medium hover:underline">
                {r.title}
              </Link>
            ),
            sortValue: (r) => r.title,
          },
          {
            key: "creator",
            header: "Creator",
            cell: (r) => (
              <span className="flex items-center gap-2">
                <Avatar src={r.creator.avatar} name={r.creator.name} className="size-6" />
                {r.creator.name}
              </span>
            ),
          },
          {
            key: "cat",
            header: "Category",
            cell: (r) => <span className="text-muted-foreground">{getCategory(r.categorySlug)?.name}</span>,
          },
          {
            key: "raised",
            header: "Raised",
            cell: (r) => (
              <span className="tabular">
                {formatMoney(r.raised, r.currency)}{" "}
                <span className="text-muted-foreground">({percent(r.raised, r.goal)}%)</span>
              </span>
            ),
            sortValue: (r) => r.raised,
          },
          { key: "status", header: "Status", cell: (r) => <RaiseStatusBadge status={r.status} /> },
          {
            key: "actions",
            header: "",
            cell: (r) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem asChild>
                    <Link href={`/admin/raises/${r.id}`}>
                      <Eye /> Review
                    </Link>
                  </DropdownMenuItem>
                  {r.status === "active" && (
                    <DropdownMenuItem
                      onSelect={() => {
                        act(r.id, "cancelled", "Cancelled Raise before procurement — refunds started", r.title);
                        toast("Raise cancelled — contributors will be refunded (simulated)");
                      }}
                    >
                      <Ban /> Cancel & refund
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          },
        ]}
      />
    </div>
  );
}

export function RaiseReviewActions({ id, title }: { id: string; title: string }) {
  const { overrides, act } = useAdmin();
  const status = overrides[id];
  if (status)
    return (
      <div className="flex items-center gap-2">
        <RaiseStatusBadge status={status as RaiseStatus} />
        <span className="text-sm text-muted-foreground">Decision recorded in audit log</span>
      </div>
    );
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog
        title="Approve this Raise?"
        description="It will become publicly discoverable and able to receive contributions."
        confirmLabel="Approve & publish"
        trigger={
          <Button variant="lime">
            <Check /> Approve
          </Button>
        }
        onConfirm={() => {
          act(id, "active", "Approved Raise", title);
          toast.success("Raise approved (simulated)");
        }}
      />
      <ConfirmDialog
        requireReason
        title="Request changes"
        description="The creator will receive your note and can resubmit."
        confirmLabel="Send request"
        trigger={
          <Button variant="outline">
            <RotateCcw /> Request changes
          </Button>
        }
        onConfirm={(reason) => {
          act(id, "draft", "Requested changes", title, reason);
          toast("Changes requested (simulated)");
        }}
      />
      <ConfirmDialog
        destructive
        requireReason
        title="Reject this Raise?"
        description="The creator will be notified. This is recorded in the audit log."
        confirmLabel="Reject"
        trigger={
          <Button variant="ghost" className="text-destructive">
            <X /> Reject
          </Button>
        }
        onConfirm={(reason) => {
          act(id, "rejected", "Rejected Raise", title, reason);
          toast("Raise rejected (simulated)");
        }}
      />
    </div>
  );
}

export function AdminUsersTable({ verificationOnly }: { verificationOnly?: boolean }) {
  const { overrides, act } = useAdmin();
  const base = users.map((u) => ({
    ...u,
    status: (overrides[u.id] ?? u.status) as typeof u.status,
    verification: (overrides[`v-${u.id}`] ?? u.verification) as typeof u.verification,
  }));
  const rows = verificationOnly ? base.filter((u) => u.verification !== "verified") : base;
  return (
    <div className="space-y-6">
      <PageHeader
        title={verificationOnly ? "Verification" : "Users"}
        description={
          verificationOnly
            ? "Identity verification requests. Documents are simulated."
            : "Search, review and moderate member accounts."
        }
      />
      <DataTable
        rows={rows}
        searchKeys={(u) => `${u.name} ${u.email} ${u.country}`}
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
            <Avatar src={u.avatar} name={u.name} className="size-7" />
            {u.name}
          </Link>
        )}
        columns={[
          {
            key: "name",
            header: "User",
            hideOnMobile: true,
            cell: (u) => (
              <Link href={`/admin/users/${u.id}`} className="flex items-center gap-2.5 hover:underline">
                <Avatar src={u.avatar} name={u.name} className="size-8" />
                <span>
                  <span className="block font-medium">{u.name}</span>
                  <span className="text-xs text-muted-foreground">{u.email}</span>
                </span>
              </Link>
            ),
            sortValue: (u) => u.name,
          },
          { key: "country", header: "Country", cell: (u) => u.country, sortValue: (u) => u.country },
          {
            key: "joined",
            header: "Joined",
            cell: (u) => <span className="text-muted-foreground">{formatDate(u.joinedAt)}</span>,
            sortValue: (u) => u.joinedAt,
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
                    description="Marks identity as verified and shows a badge."
                    confirmLabel="Verify"
                    trigger={
                      <Button size="sm" variant="outline">
                        <ShieldCheck /> Approve
                      </Button>
                    }
                    onConfirm={() => {
                      act(`v-${u.id}`, "verified", "Verified identity", u.name);
                      toast.success("Verified (simulated)");
                    }}
                  />
                  <ConfirmDialog
                    destructive
                    requireReason
                    title="Decline verification?"
                    description="The user can resubmit."
                    confirmLabel="Decline"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Decline
                      </Button>
                    }
                    onConfirm={(r) => {
                      act(`v-${u.id}`, "unverified", "Declined verification", u.name, r);
                      toast("Declined (simulated)");
                    }}
                  />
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

export function UserModerationActions({ id, name, status }: { id: string; name: string; status: string }) {
  const { overrides, act } = useAdmin();
  const current = overrides[id] ?? status;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusPill value={current} />
      {current !== "active" && (
        <ConfirmDialog
          title={`Reinstate ${name}?`}
          description="Restores full access."
          confirmLabel="Reinstate"
          requireReason
          trigger={
            <Button variant="outline" size="sm">
              Reinstate
            </Button>
          }
          onConfirm={(r) => {
            act(id, "active", "Reinstated user", name, r);
            toast("Reinstated (simulated)");
          }}
        />
      )}
      {current === "active" && (
        <ConfirmDialog
          title={`Restrict ${name}?`}
          description="They won't be able to create Raises, post or apply to opportunities."
          confirmLabel="Restrict"
          requireReason
          trigger={
            <Button variant="outline" size="sm">
              Restrict
            </Button>
          }
          onConfirm={(r) => {
            act(id, "restricted", "Restricted user", name, r);
            toast("Restricted (simulated)");
          }}
        />
      )}
      {current !== "suspended" && (
        <ConfirmDialog
          destructive
          title={`Suspend ${name}?`}
          description="Suspends the account and hides their Raises."
          confirmLabel="Suspend"
          requireReason
          trigger={
            <Button variant="ghost" size="sm" className="text-destructive">
              Suspend
            </Button>
          }
          onConfirm={(r) => {
            act(id, "suspended", "Suspended user", name, r);
            toast("Suspended (simulated)");
          }}
        />
      )}
    </div>
  );
}

export function AdminTransactionsTable() {
  const rows = platformTransactions();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Contributions & transactions"
        description="Platform-wide ledger (demo data, simulated payments)."
      />
      <DataTable
        rows={rows}
        pageSize={10}
        searchKeys={(t) => `${t.id} ${t.contributorName} ${t.raiseTitle}`}
        filters={{
          label: "Status",
          options: [
            { label: "Succeeded", value: "succeeded" },
            { label: "Pending", value: "pending" },
            { label: "Failed", value: "failed" },
          ],
          get: (t) => t.status,
        }}
        mobileTitle={(t) => (
          <Link href={`/admin/transactions/${t.id}`} className="font-mono text-xs">
            {t.id.toUpperCase()}
          </Link>
        )}
        columns={[
          {
            key: "id",
            header: "Reference",
            hideOnMobile: true,
            cell: (t) => (
              <Link href={`/admin/transactions/${t.id}`} className="font-mono text-xs hover:underline">
                {t.id.toUpperCase()}
              </Link>
            ),
          },
          { key: "who", header: "Contributor", cell: (t) => t.contributorName, sortValue: (t) => t.contributorName },
          {
            key: "raise",
            header: "Raise",
            cell: (t) => <span className="line-clamp-1 max-w-[220px] text-muted-foreground">{t.raiseTitle}</span>,
          },
          {
            key: "amount",
            header: "Amount",
            cell: (t) => (
              <span className="font-medium tabular">{formatMoney(t.amount, t.currency, { cents: true })}</span>
            ),
            sortValue: (t) => t.amount,
          },
          {
            key: "date",
            header: "Date",
            cell: (t) => <span className="text-muted-foreground">{formatDate(t.date, "d MMM, HH:mm")}</span>,
            sortValue: (t) => t.date,
          },
          { key: "status", header: "Status", cell: (t) => <ContributionStatusBadge status={t.status} /> },
        ]}
      />
    </div>
  );
}

export function AdminReportsTable() {
  const { overrides, act } = useAdmin();
  const rows = reports.map((r) => ({ ...r, status: (overrides[r.id] ?? r.status) as typeof r.status }));
  return (
    <div className="space-y-6">
      <PageHeader title="Fraud & content reports" description="Reports submitted by members about Raises and users." />
      <DataTable
        rows={rows}
        searchKeys={(r) => `${r.targetLabel} ${r.reason} ${r.reporter}`}
        filters={{
          label: "Status",
          options: [
            { label: "Open", value: "open" },
            { label: "Investigating", value: "investigating" },
            { label: "Resolved", value: "resolved" },
            { label: "Dismissed", value: "dismissed" },
          ],
          get: (r) => r.status,
        }}
        mobileTitle={(r) => <span className="font-medium">{r.reason}</span>}
        columns={[
          { key: "id", header: "ID", cell: (r) => <span className="font-mono text-xs">{r.id.toUpperCase()}</span> },
          {
            key: "target",
            header: "Target",
            cell: (r) => (
              <Link
                href={r.kind === "raise" ? `/admin/raises/${r.targetId}` : `/admin/users/${r.targetId}`}
                className="line-clamp-1 max-w-[220px] hover:underline"
              >
                <span className="text-xs text-muted-foreground capitalize">{r.kind}: </span>
                {r.targetLabel}
              </Link>
            ),
          },
          {
            key: "reason",
            header: "Reason",
            hideOnMobile: true,
            cell: (r) => <span title={r.details}>{r.reason}</span>,
          },
          {
            key: "priority",
            header: "Priority",
            cell: (r) => <StatusPill value={r.priority} />,
            sortValue: (r) => ({ high: 3, medium: 2, low: 1 })[r.priority],
          },
          {
            key: "date",
            header: "Reported",
            cell: (r) => <span className="text-muted-foreground">{relative(r.date)}</span>,
            sortValue: (r) => r.date,
          },
          { key: "status", header: "Status", cell: (r) => <StatusPill value={r.status} /> },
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
                      onClick={() => {
                        act(r.id, "investigating", "Started investigation", r.id.toUpperCase());
                        toast("Marked investigating");
                      }}
                    >
                      Investigate
                    </Button>
                  )}
                  <ConfirmDialog
                    requireReason
                    title="Resolve report?"
                    description="Record the outcome for the audit log."
                    confirmLabel="Resolve"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Resolve
                      </Button>
                    }
                    onConfirm={(reason) => {
                      act(r.id, "resolved", "Resolved report", r.id.toUpperCase(), reason);
                      toast.success("Resolved (simulated)");
                    }}
                  />
                </div>
              ) : null,
          },
        ]}
      />
    </div>
  );
}

export function AdminDisputesTable() {
  const { overrides, act } = useAdmin();
  const rows = disputes.map((d) => ({
    ...d,
    status: (overrides[d.id] ?? d.status) as typeof d.status,
    raise: raises.find((r) => r.id === d.raiseId),
  }));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Disputes"
        description="Payment disputes raised by contributors. Outcomes depend on the (undecided) refund policy."
      />
      <DataTable
        rows={rows}
        searchKeys={(d) => `${d.id} ${d.opener} ${d.reason}`}
        mobileTitle={(d) => <span className="font-medium">{d.reason}</span>}
        columns={[
          { key: "id", header: "ID", cell: (d) => <span className="font-mono text-xs">{d.id}</span> },
          { key: "opener", header: "Opened by", cell: (d) => d.opener },
          { key: "reason", header: "Reason", hideOnMobile: true, cell: (d) => d.reason },
          {
            key: "raise",
            header: "Raise",
            cell: (d) => <span className="line-clamp-1 max-w-[200px] text-muted-foreground">{d.raise?.title}</span>,
          },
          { key: "amount", header: "Amount", cell: (d) => <span className="tabular">{formatMoney(d.amount)}</span> },
          { key: "status", header: "Status", cell: (d) => <StatusPill value={d.status} /> },
          {
            key: "act",
            header: "",
            cell: (d) =>
              d.status === "under_review" || d.status === "submitted" ? (
                <div className="flex gap-1">
                  <ConfirmDialog
                    requireReason
                    title="Refund contributor?"
                    description="Simulated — no money moves."
                    confirmLabel="Approve refund"
                    trigger={
                      <Button size="sm" variant="outline">
                        Refund
                      </Button>
                    }
                    onConfirm={(r) => {
                      act(d.id, "resolved", "Approved refund", d.id, r);
                      toast.success("Refund approved (simulated)");
                    }}
                  />
                  <ConfirmDialog
                    destructive
                    requireReason
                    title="Reject dispute?"
                    description="The contributor will be notified."
                    confirmLabel="Reject"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Reject
                      </Button>
                    }
                    onConfirm={(r) => {
                      act(d.id, "rejected", "Rejected dispute", d.id, r);
                      toast("Dispute rejected");
                    }}
                  />
                </div>
              ) : null,
          },
        ]}
      />
    </div>
  );
}

export function AdminSupportTable() {
  return (
    <div className="space-y-6">
      <PageHeader title="Support tickets" description="Member requests." />
      <DataTable
        rows={tickets}
        searchKeys={(t) => `${t.id} ${t.subject} ${t.requester}`}
        filters={{
          label: "Status",
          options: [
            { label: "Open", value: "open" },
            { label: "Awaiting reply", value: "awaiting_reply" },
            { label: "Resolved", value: "resolved" },
          ],
          get: (t) => t.status,
        }}
        mobileTitle={(t) => <span className="font-medium">{t.subject}</span>}
        columns={[
          { key: "id", header: "ID", cell: (t) => <span className="font-mono text-xs">{t.id}</span> },
          {
            key: "subject",
            header: "Subject",
            hideOnMobile: true,
            cell: (t) => <span className="font-medium">{t.subject}</span>,
          },
          { key: "req", header: "Requester", cell: (t) => t.requester },
          { key: "cat", header: "Category", cell: (t) => <span className="text-muted-foreground">{t.category}</span> },
          {
            key: "date",
            header: "Opened",
            cell: (t) => <span className="text-muted-foreground">{relative(t.date)}</span>,
            sortValue: (t) => t.date,
          },
          { key: "status", header: "Status", cell: (t) => <StatusPill value={t.status} /> },
          { key: "msgs", header: "Messages", cell: (t) => <span className="tabular">{t.messages.length}</span> },
        ]}
      />
    </div>
  );
}

export function AdminAuditLog() {
  const { log } = useAdmin();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Every administrative action, newest first. Session actions are appended live."
      />
      <DataTable
        rows={log}
        pageSize={12}
        searchKeys={(l) => `${l.actor} ${l.action} ${l.target}`}
        columns={[
          {
            key: "date",
            header: "When",
            cell: (l) => (
              <span className="text-muted-foreground tabular">{formatDate(l.date, "d MMM yyyy, HH:mm")}</span>
            ),
            sortValue: (l) => l.date,
          },
          { key: "actor", header: "Actor", cell: (l) => <span className="font-medium">{l.actor}</span> },
          { key: "action", header: "Action", cell: (l) => l.action },
          { key: "target", header: "Target", cell: (l) => <span className="text-muted-foreground">{l.target}</span> },
        ]}
      />
    </div>
  );
}
