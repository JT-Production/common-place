"use client";
/**
 * Admin Raise moderation on the real database (Phase 3). Every action calls a security-definer function that
 * checks `is_admin()`, writes `audit_logs` and notifies the creator (and supporters, for extensions).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Check, Eye, FileText, Loader2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RaiseStatusBadge, StatusPill } from "@/components/shared/status-badge";
import { PageHeader } from "@/components/shared/headers";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { getSupabase } from "@/lib/supabase/client";
import {
  cancelRaise,
  decideExtension,
  evidenceSignedUrl,
  fetchExtensions,
  raiseErrorMessage,
  reviewRaise,
  type LiveRaise,
} from "@/lib/backend/raises";
import { useAdminRaises } from "@/features/raises/use-raises";
import { getCategory } from "@/mocks/categories";
import { formatDate, formatMoney, percent, relative } from "@/lib/formatters";
import type { RaiseStatus } from "@/types";

const sb = () => getSupabase()!;

export function LiveAdminRaisesTable() {
  const { raises, ready, error, refetch } = useAdminRaises();
  const pending = raises.filter((r) => r.status === "pending").length;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Raise management"
        description={
          pending
            ? `${pending} waiting for review. Approve to publish, or send back with a reason.`
            : "Review submissions and moderate live Raises."
        }
      />
      {error ? (
        <ErrorState description={raiseErrorMessage(error)} onRetry={() => refetch()} />
      ) : (
        <DataTable
          rows={raises as LiveRaise[]}
          empty={ready ? "No Raises have been submitted yet" : "Loading…"}
          searchKeys={(r) => `${r.title} ${r.creator.name}`}
          filters={{
            label: "Status",
            options: [
              { label: "In review", value: "pending" },
              { label: "Live", value: "active" },
              { label: "Funded", value: "completed" },
              { label: "Ended", value: "unsuccessful" },
              { label: "Changes requested", value: "rejected" },
              { label: "Cancelled", value: "cancelled" },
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
                <Link
                  href={`/admin/raises/${r.id}`}
                  className="block max-w-[280px] truncate font-medium hover:underline"
                >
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
              cell: (r) => <span className="text-muted-foreground">{getCategory(r.categorySlug)?.name ?? "—"}</span>,
            },
            {
              key: "submitted",
              header: "Submitted",
              cell: (r) => (
                <span className="text-muted-foreground">{r.submittedAt ? relative(r.submittedAt) : "—"}</span>
              ),
              sortValue: (r) => r.submittedAt ?? "",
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
                <Button asChild size="sm" variant={r.status === "pending" ? "default" : "ghost"}>
                  <Link href={`/admin/raises/${r.id}`}>
                    <Eye /> {r.status === "pending" ? "Review" : "Open"}
                  </Link>
                </Button>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}

export function LiveRaiseReviewActions({ id, status }: { id: string; status: RaiseStatus }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const done = async (msg: string) => {
    toast.success(msg);
    await queryClient.invalidateQueries({ queryKey: ["raises"] });
    router.refresh();
  };
  const run = async (fn: () => Promise<void>, msg: string) => {
    try {
      await fn();
      await done(msg);
      return true;
    } catch (e) {
      toast.error("That didn't go through", { description: raiseErrorMessage(e) });
      return false;
    }
  };

  if (status === "pending")
    return (
      <div className="flex flex-wrap gap-2">
        <ConfirmDialog
          title="Approve and publish?"
          description="It goes live straight away: public, shareable and saveable. Contributions open when payments launch. The creator is notified."
          confirmLabel="Approve & publish"
          trigger={
            <Button variant="lime">
              <Check /> Approve
            </Button>
          }
          onConfirm={() => run(() => reviewRaise(sb(), id, true), "Raise approved and published")}
        />
        <ConfirmDialog
          requireReason
          minReason={10}
          reasonLabel="What needs to change? (sent to the creator, recorded in the audit log)"
          title="Send back for changes"
          description="The creator sees your reason, can edit the Raise and resubmit it."
          confirmLabel="Send back"
          trigger={
            <Button variant="outline">
              <X /> Reject with reason
            </Button>
          }
          onConfirm={(reason) => run(() => reviewRaise(sb(), id, false, reason), "Sent back to the creator")}
        />
      </div>
    );
  if (status === "active")
    return (
      <ConfirmDialog
        destructive
        requireReason
        minReason={10}
        title="Take this Raise down?"
        description="It stops being public. The creator and everyone who saved it are notified. This can't be undone."
        confirmLabel="Cancel Raise"
        trigger={
          <Button variant="ghost" className="text-destructive">
            <Ban /> Cancel Raise
          </Button>
        }
        onConfirm={(reason) => run(() => cancelRaise(sb(), id, reason), "Raise cancelled")}
      />
    );
  return (
    <div className="flex items-center gap-2">
      <RaiseStatusBadge status={status} />
      <span className="text-sm text-muted-foreground">No action needed</span>
    </div>
  );
}

/** Private evidence: opened through short-lived signed links (Storage RLS allows creator + admins only). */
export function EvidenceList({ items }: { items: LiveRaise["evidenceItems"] }) {
  const [opening, setOpening] = useState<string | null>(null);
  if (!items.length) return <p className="text-sm text-muted-foreground">No evidence attached.</p>;
  return (
    <ul className="divide-y rounded-2xl border">
      {items.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{e.name}</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] capitalize">{e.kind}</span>
          {e.path ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={opening === e.id}
              onClick={async () => {
                const tab = window.open("", "_blank");
                setOpening(e.id);
                try {
                  const url = await evidenceSignedUrl(sb(), e.path!);
                  if (tab) tab.location.href = url;
                  else window.location.href = url;
                } catch (err) {
                  tab?.close();
                  toast.error("Couldn't open the file", { description: raiseErrorMessage(err) });
                } finally {
                  setOpening(null);
                }
              }}
            >
              {opening === e.id ? <Loader2 className="animate-spin" /> : null} Open
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">name only</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function LiveAdminExtensions() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["raises", "extensions"], queryFn: () => fetchExtensions(sb()) });
  const decide = async (id: string, approve: boolean, note?: string) => {
    try {
      await decideExtension(sb(), id, approve, note);
      toast.success(approve ? "Extension approved — creator and supporters notified" : "Extension declined");
      await queryClient.invalidateQueries({ queryKey: ["raises"] });
      return true;
    } catch (e) {
      toast.error("That didn't go through", { description: raiseErrorMessage(e) });
      return false;
    }
  };
  const rows = q.data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Deadline extensions"
        description="Creators can ask once to extend a live Raise by up to 7 days. Approving moves the deadline and notifies supporters."
      />
      {q.error ? (
        <ErrorState description={raiseErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : (
        <DataTable
          rows={rows}
          empty={q.isFetched ? "No extension requests" : "Loading…"}
          mobileTitle={(r) => <span className="font-medium">{r.raise?.title}</span>}
          columns={[
            {
              key: "raise",
              header: "Raise",
              hideOnMobile: true,
              cell: (r) => (
                <Link
                  href={`/admin/raises/${r.raise_id}`}
                  className="block max-w-[240px] truncate font-medium hover:underline"
                >
                  {r.raise?.title ?? "Raise"}
                </Link>
              ),
            },
            {
              key: "creator",
              header: "Creator",
              cell: (r) => <span className="text-muted-foreground">{r.raise?.creator?.name ?? "—"}</span>,
            },
            {
              key: "dates",
              header: "Deadline",
              cell: (r) => (
                <span className="text-xs">
                  {formatDate(r.old_deadline, "d MMM")} →{" "}
                  <span className="font-medium">{formatDate(r.new_deadline, "d MMM yyyy")}</span>
                </span>
              ),
            },
            {
              key: "reason",
              header: "Reason",
              cell: (r) => <span className="line-clamp-2 max-w-[260px] text-xs">{r.reason}</span>,
            },
            { key: "status", header: "Status", cell: (r) => <StatusPill value={r.status} /> },
            {
              key: "act",
              header: "",
              cell: (r) =>
                r.status === "pending" ? (
                  <div className="flex gap-1">
                    <ConfirmDialog
                      title="Approve extension?"
                      description={`The deadline moves to ${formatDate(r.new_deadline)}. The creator and everyone who saved or supported the Raise are notified.`}
                      confirmLabel="Approve"
                      trigger={
                        <Button size="sm" variant="outline">
                          Approve
                        </Button>
                      }
                      onConfirm={() => decide(r.id, true)}
                    />
                    <ConfirmDialog
                      requireReason
                      reasonLabel="Note to the creator (recorded in the audit log)"
                      title="Decline extension?"
                      description="The original deadline stands. A Raise can only ask once."
                      confirmLabel="Decline"
                      trigger={
                        <Button size="sm" variant="ghost">
                          Decline
                        </Button>
                      }
                      onConfirm={(note) => decide(r.id, false, note)}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">{r.decision_note ?? ""}</span>
                ),
            },
          ]}
        />
      )}
    </div>
  );
}
