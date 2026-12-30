"use client";
/**
 * Admin screens for organisations and their opportunities on real data
 * (supabase/migrations/0007_orgs_verification.sql). Verification is a manual check of the website,
 * official email and description — no certificate uploads.
 */
import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Globe, Loader2, Mail, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/headers";
import { ErrorState } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { getSupabase } from "@/lib/supabase/client";
import {
  emailMatchesWebsite,
  fetchAdminOpportunities,
  fetchAdminOrgs,
  setOpportunityPublished,
  setOrgVerification,
  type AdminOrg,
} from "@/lib/backend/orgs";
import { orgKindLabels } from "@/mocks/institutions";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { formatDate, formatNumber } from "@/lib/formatters";
import type { Opportunity } from "@/types";

const sb = () => getSupabase()!;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function useInvalidate() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [["admin"], ["raises", "admin-queue"], ["public-opps"], ["public-orgs"], ["opportunity"], ["org-page"]].map((k) =>
        qc.invalidateQueries({ queryKey: k }),
      ),
    );
}

const VERIFICATION_ORDER = { pending: 0, unverified: 1, verified: 2 } as const;

/* ───────────── Institutions ───────────── */

export function LiveAdminInstitutions() {
  const q = useQuery({ queryKey: ["admin", "orgs"], queryFn: () => fetchAdminOrgs(sb()) });
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = [...(q.data ?? [])].sort(
    (a, b) =>
      VERIFICATION_ORDER[a.verification] - VERIFICATION_ORDER[b.verification] ||
      (b.submitted_at ?? b.created_at).localeCompare(a.submitted_at ?? a.created_at),
  );
  const pending = rows.filter((o) => o.verification === "pending").length;
  const open = rows.find((o) => o.id === openId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutions"
        description={`Check each organisation's website, official email and description before it can publish.${
          q.data ? ` ${pending} waiting for review.` : ""
        }`}
      />
      {q.isLoading ? (
        <Skeleton className="h-72 w-full rounded-3xl" />
      ) : q.error ? (
        <ErrorState description={errText(q.error)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          rows={rows}
          searchKeys={(o) => `${o.name} ${o.website ?? ""} ${o.contact_email ?? ""} ${o.login_email}`}
          filters={{
            label: "Verification",
            get: (o) => o.verification,
            options: [
              { label: "Pending", value: "pending" },
              { label: "Verified", value: "verified" },
              { label: "Unverified", value: "unverified" },
            ],
          }}
          empty="No organisations have signed up yet."
          mobileTitle={(o) => <span className="font-medium">{o.name}</span>}
          columns={[
            {
              key: "name",
              header: "Organisation",
              hideOnMobile: true,
              cell: (o) => (
                <span className="flex min-w-0 items-center gap-2">
                  <AuthorAvatar
                    author={{ type: "org", name: o.name, avatar: o.logo_url ?? "" }}
                    className="size-7 text-[10px]"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{o.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{o.login_email}</span>
                  </span>
                </span>
              ),
              sortValue: (o) => o.name,
            },
            { key: "kind", header: "Type", cell: (o) => orgKindLabels[o.kind], hideOnMobile: true },
            {
              key: "opps",
              header: "Live / total",
              cell: (o) => (
                <span className="tabular">
                  {o.live_opportunities} / {o.opportunities}
                </span>
              ),
              sortValue: (o) => o.opportunities,
            },
            {
              key: "submitted",
              header: "Submitted",
              cell: (o) => (o.submitted_at ? formatDate(o.submitted_at, "d MMM yyyy") : "—"),
              sortValue: (o) => o.submitted_at ?? "",
            },
            {
              key: "ver",
              header: "Verification",
              cell: (o) => (
                <span className="flex flex-wrap items-center gap-1">
                  <StatusPill value={o.verification} />
                  {o.owner_status !== "active" && <StatusPill value={o.owner_status} />}
                </span>
              ),
            },
            {
              key: "act",
              header: "",
              cell: (o) => (
                <Button
                  size="sm"
                  variant={o.verification === "pending" ? "default" : "outline"}
                  onClick={() => setOpenId(o.id)}
                >
                  {o.verification === "pending" ? "Review" : "Details"}
                </Button>
              ),
            },
          ]}
        />
      )}
      <OrgReviewDialog org={open} onClose={() => setOpenId(null)} />
    </div>
  );
}

function OrgReviewDialog({ org, onClose }: { org: AdminOrg | null; onClose: () => void }) {
  const invalidate = useInvalidate();
  const [busy, setBusy] = useState(false);
  const run = async (verified: boolean, reason?: string) => {
    if (!org) return;
    setBusy(true);
    try {
      await setOrgVerification(sb(), org.id, verified, reason);
      await invalidate();
      toast.success(verified ? `${org.name} verified — they can publish now` : `${org.name} told what to fix`);
      onClose();
    } catch (e) {
      toast.error("Couldn't update verification", { description: errText(e) });
    } finally {
      setBusy(false);
    }
  };
  const match = org ? emailMatchesWebsite(org.contact_email, org.website) : false;
  const checks = org
    ? [
        { ok: !!org.website, label: "Website given" },
        { ok: !!org.contact_email, label: "Official email given" },
        { ok: match, label: "Email domain matches the website", hint: "Not required — some use a shared domain." },
        { ok: (org.description ?? "").trim().length >= 30, label: "Description (30+ characters)" },
      ]
    : [];

  return (
    <Dialog open={!!org} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        className="sm:max-w-lg"
        title={org?.name ?? "Organisation"}
        description={
          org
            ? `${orgKindLabels[org.kind]}${org.location ? ` · ${org.location}` : ""} · joined ${formatDate(org.created_at, "d MMM yyyy")}`
            : undefined
        }
      >
        {org && (
          <>
            <div className="space-y-4 text-sm">
              <dl className="space-y-2">
                <div className="flex items-start gap-2">
                  <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <dt className="sr-only">Website</dt>
                  <dd className="min-w-0 break-all">
                    {org.website ? (
                      <a href={org.website} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                        {org.website}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">No website</span>
                    )}
                  </dd>
                </div>
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <dt className="sr-only">Official email</dt>
                  <dd className="min-w-0 break-all">
                    {org.contact_email ?? <span className="text-muted-foreground">No official email</span>}
                    <span className="block text-xs text-muted-foreground">Login: {org.login_email}</span>
                  </dd>
                </div>
              </dl>
              <div className="rounded-2xl bg-secondary p-3">
                <p className="text-xs font-medium text-muted-foreground">Description</p>
                <p className="mt-1 whitespace-pre-line">{org.description || "—"}</p>
              </div>
              <ul className="space-y-1.5">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-start gap-2">
                    {c.ok ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    ) : (
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
                    )}
                    <span>
                      {c.label}
                      {!c.ok && c.hint && <span className="block text-xs text-muted-foreground">{c.hint}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                {formatNumber(org.opportunities)} opportunities ({org.live_opportunities} live) ·{" "}
                {formatNumber(org.applications)} applications
                {org.owner_status !== "active" && ` · account ${org.owner_status}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button asChild variant="ghost" size="sm">
                <Link href={`/org/${org.slug}`} target="_blank">
                  Public page <ExternalLink />
                </Link>
              </Button>
              <span className="flex-1" />
              {org.verification === "verified" ? (
                <ConfirmDialog
                  requireReason
                  destructive
                  title="Remove verification?"
                  description="Their open opportunities stay up, but they can't publish new ones until verified again. The reason is sent to them."
                  confirmLabel="Remove verification"
                  trigger={
                    <Button variant="outline" size="sm" disabled={busy}>
                      Remove verification
                    </Button>
                  }
                  onConfirm={(r) => run(false, r)}
                />
              ) : (
                <>
                  <ConfirmDialog
                    requireReason
                    title="Ask them to fix something?"
                    description="They're told what's missing and can resubmit from their profile. They stay unable to publish."
                    confirmLabel="Send"
                    reasonLabel="What needs fixing"
                    trigger={
                      <Button variant="outline" size="sm" disabled={busy}>
                        Request changes
                      </Button>
                    }
                    onConfirm={(r) => run(false, r)}
                  />
                  <Button size="sm" disabled={busy || org.verification !== "pending"} onClick={() => run(true)}>
                    {busy && <Loader2 className="animate-spin" />} Verify
                  </Button>
                </>
              )}
            </div>
            {org.verification === "unverified" && (
              <p className="text-xs text-muted-foreground">
                They haven&apos;t submitted for verification yet (or were asked to change something).
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Opportunities posted on Commonplace ───────────── */

export function LiveAdminOpportunities({ embedded = false }: { embedded?: boolean }) {
  const q = useQuery({ queryKey: ["admin", "opportunities"], queryFn: () => fetchAdminOpportunities(sb()) });
  const invalidate = useInvalidate();
  const act = async (o: Opportunity, publish: boolean, reason?: string) => {
    try {
      await setOpportunityPublished(sb(), o.id, publish, reason);
      await invalidate();
      toast.success(publish ? "Opportunity restored" : "Opportunity unpublished — the organisation has been told");
    } catch (e) {
      toast.error("Couldn't update the opportunity", { description: errText(e) });
    }
  };
  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title="Opportunities"
          description="Opportunities from verified organisations go live straight away. Unpublish anything that breaks the guidelines."
        />
      )}
      {q.isLoading ? (
        <Skeleton className="h-72 w-full rounded-3xl" />
      ) : q.error ? (
        <ErrorState description={errText(q.error)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          rows={q.data ?? []}
          searchKeys={(o) => `${o.title} ${o.org?.name ?? ""}`}
          filters={{
            label: "Status",
            get: (o) => o.status,
            options: ["open", "closed", "unpublished"].map((s) => ({
              label: s[0].toUpperCase() + s.slice(1),
              value: s,
            })),
          }}
          empty="No organisation has published an opportunity yet."
          mobileTitle={(o) => <span className="font-medium">{o.title}</span>}
          columns={[
            {
              key: "title",
              header: "Opportunity",
              hideOnMobile: true,
              cell: (o) => (
                <Link
                  href={`/opportunities/${o.slug}`}
                  target="_blank"
                  className="block max-w-[280px] min-w-0 hover:underline"
                >
                  <span className="block truncate font-medium">{o.title}</span>
                  <span className="block text-xs text-muted-foreground">{opportunityTypeLabels[o.type]}</span>
                </Link>
              ),
            },
            { key: "org", header: "Organisation", cell: (o) => o.org?.name ?? "—" },
            {
              key: "apps",
              header: "Applicants",
              cell: (o) => <span className="tabular">{formatNumber(o.applicants)}</span>,
              sortValue: (o) => o.applicants,
            },
            {
              key: "closes",
              header: "Closes",
              cell: (o) => formatDate(o.closesAt, "d MMM yyyy"),
              sortValue: (o) => o.closesAt,
            },
            {
              key: "status",
              header: "Status",
              cell: (o) => (
                <span className="block">
                  <StatusPill value={o.status} />
                  {o.unpublishedReason && (
                    <span
                      className="mt-1 block max-w-[220px] truncate text-xs text-muted-foreground"
                      title={o.unpublishedReason}
                    >
                      {o.unpublishedReason}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: "act",
              header: "",
              cell: (o) =>
                o.status === "unpublished" ? (
                  <ConfirmDialog
                    title="Restore this opportunity?"
                    description="It goes back to open (or closed if its deadline has passed) and the organisation is told."
                    confirmLabel="Restore"
                    trigger={
                      <Button size="sm" variant="outline">
                        Restore
                      </Button>
                    }
                    onConfirm={() => act(o, true)}
                  />
                ) : (
                  <ConfirmDialog
                    requireReason
                    destructive
                    title="Unpublish this opportunity?"
                    description="It's hidden from Commonplace and no one can apply. The reason is shared with the organisation."
                    confirmLabel="Unpublish"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Unpublish
                      </Button>
                    }
                    onConfirm={(r) => act(o, false, r)}
                  />
                ),
            },
          ]}
        />
      )}
    </div>
  );
}
