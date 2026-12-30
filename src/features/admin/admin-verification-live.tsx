"use client";
/** Admin queue for identity verification requests (government ID only — supabase/migrations/0007). */
import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/headers";
import { ErrorState } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSupabase } from "@/lib/supabase/client";
import { signedUrl } from "@/lib/backend/orgs";
import { setUserVerification } from "@/lib/backend/admin";
import {
  docTypeLabel,
  fetchVerificationRequests,
  ID_BUCKET,
  type VerificationRequest,
} from "@/lib/backend/verification";
import { formatDate, relative } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const sb = () => getSupabase()!;
const VIEWS = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Declined" },
] as const;
type View = (typeof VIEWS)[number]["id"];

/** Case- and accent-insensitive comparison, so "Adé Okafor" ≈ "ade okafor". */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");

export function LiveVerificationQueue() {
  const [view, setView] = useState<View>("pending");
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "verification", view],
    queryFn: () => fetchVerificationRequests(sb(), view),
  });

  const openId = async (r: VerificationRequest) => {
    const tab = window.open("", "_blank");
    try {
      const url = await signedUrl(sb(), ID_BUCKET, r.document_path, 120);
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
    } catch (e) {
      tab?.close();
      toast.error((e as Error).message);
    }
  };
  const decide = async (r: VerificationRequest, ok: boolean, reason?: string) => {
    try {
      await setUserVerification(sb(), r.user_id, ok, reason);
      toast.success(ok ? `${r.legal_name} is verified` : "Verification declined", {
        description: "They've been notified.",
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin"] }),
        qc.invalidateQueries({ queryKey: ["raises", "admin-queue"] }),
      ]);
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verification"
        description="Check each government ID against the name given. Verification is needed before a Raise is paid out."
      />
      <div className="flex gap-2" role="group" aria-label="Show requests">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={view === v.id}
            onClick={() => setView(v.id)}
            className={cn(
              "h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium",
              view === v.id ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
      {q.isLoading ? (
        <Skeleton className="h-64 w-full rounded-3xl" />
      ) : q.error ? (
        <ErrorState description={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          rows={q.data ?? []}
          empty={view === "pending" ? "No IDs waiting for review." : "Nothing here yet."}
          searchKeys={(r) => `${r.legal_name} ${r.profiles?.name ?? ""} ${r.profiles?.username ?? ""}`}
          mobileTitle={(r) => <span className="font-medium">{r.legal_name}</span>}
          columns={[
            {
              key: "who",
              header: "Member",
              hideOnMobile: true,
              cell: (r) => (
                <Link href={`/admin/users/${r.user_id}`} className="flex items-center gap-2.5 hover:underline">
                  <Avatar src={r.profiles?.avatar_url ?? ""} name={r.profiles?.name ?? ""} className="size-8" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.profiles?.name || "Member"}</span>
                    {r.profiles?.username && (
                      <span className="block truncate text-xs text-muted-foreground">@{r.profiles.username}</span>
                    )}
                  </span>
                </Link>
              ),
            },
            {
              key: "legal",
              header: "Name on ID",
              cell: (r) => {
                const differs = r.profiles?.name && norm(r.profiles.name) !== norm(r.legal_name);
                return (
                  <span className="block">
                    <span className="font-medium">{r.legal_name}</span>
                    {differs && <span className="block text-xs text-warning">Differs from profile name</span>}
                  </span>
                );
              },
            },
            {
              key: "doc",
              header: "Document",
              cell: (r) => (
                <span className="block text-sm">
                  {docTypeLabel(r.doc_type)}
                  <span className="block text-xs text-muted-foreground">{r.doc_country}</span>
                </span>
              ),
            },
            {
              key: "when",
              header: view === "pending" ? "Submitted" : "Reviewed",
              cell: (r) => (
                <span className="text-muted-foreground" title={formatDate(r.created_at)}>
                  {view === "pending" ? relative(r.created_at) : formatDate(r.reviewed_at ?? r.created_at)}
                </span>
              ),
              sortValue: (r) => r.reviewed_at ?? r.created_at,
            },
            ...(view === "rejected"
              ? [
                  {
                    key: "reason",
                    header: "Reason",
                    cell: (r: VerificationRequest) => (
                      <span
                        className="block max-w-[240px] truncate text-muted-foreground"
                        title={r.decision_reason ?? ""}
                      >
                        {r.decision_reason ?? "—"}
                      </span>
                    ),
                  },
                ]
              : []),
            {
              key: "act",
              header: "",
              cell: (r) => (
                <div className="flex flex-wrap justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openId(r)}>
                    <Eye /> View ID
                  </Button>
                  {r.status === "pending" ? (
                    <>
                      <ConfirmDialog
                        title={`Verify ${r.legal_name}?`}
                        description="Only approve if the ID is genuine, readable, in date and matches this name. They get a verified badge and can be paid out."
                        confirmLabel="Verify"
                        trigger={
                          <Button size="sm" variant="outline">
                            <ShieldCheck /> Verify
                          </Button>
                        }
                        onConfirm={() => decide(r, true)}
                      />
                      <ConfirmDialog
                        destructive
                        requireReason
                        title="Decline this ID?"
                        description="Tell them what to fix (e.g. blurry photo, expired, name doesn't match). They can send it again."
                        confirmLabel="Decline"
                        reasonLabel="What to fix"
                        trigger={
                          <Button size="sm" variant="ghost">
                            Decline
                          </Button>
                        }
                        onConfirm={(reason) => decide(r, false, reason)}
                      />
                    </>
                  ) : (
                    <StatusPill value={r.status === "approved" ? "verified" : "rejected"} />
                  )}
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
