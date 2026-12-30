"use client";
import Link from "next/link";
import { ArrowRight, FileCheck2, Inbox, Megaphone, Plus, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusPill } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useOrgData } from "@/features/workspace/use-org-data";
import { OrgPending } from "@/features/workspace/org-pending";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { formatDate, formatNumber, relative } from "@/lib/formatters";

export default function WorkspaceOverview() {
  const { hydrated, org, opps, apps, error } = useOrgData();
  if (!hydrated || !org) return <OrgPending error={error} />;
  const open = opps.filter((o) => o.status === "open");
  const totalApplicants = opps.reduce((a, o) => a + o.applicants, 0);
  const newApps = apps.filter((a) => a.status === "submitted");
  const shortlisted = apps.filter((a) => a.status === "shortlisted");
  const verified = org.verification === "verified";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={org.name}
        title="Workspace"
        description="Publish opportunities, review applications and track funding commitments."
        actions={
          <Button asChild variant="lime">
            <Link href="/workspace/opportunities/new">
              <Plus /> New opportunity
            </Link>
          </Button>
        }
      />
      <div
        className={`flex items-start gap-3 rounded-2xl p-4 text-sm ${verified ? "bg-success-soft" : "bg-warning-soft"}`}
      >
        {verified ? (
          <ShieldCheck className="size-5 shrink-0 text-success" />
        ) : (
          <ShieldAlert className="size-5 shrink-0 text-warning" />
        )}
        <p>
          {verified ? (
            <>
              <span className="font-medium">Verified organisation.</span> Opportunities go live as soon as you publish
              them.
            </>
          ) : org.verification === "pending" ? (
            <>
              <span className="font-medium">Verification in review.</span> A Commonplace admin is checking your website
              and official email. You can prepare drafts in the meantime.
            </>
          ) : (
            <>
              <span className="font-medium">Get verified to publish.</span> Add your website, an official email and a
              short description, then submit them for review. You can prepare drafts now.{" "}
              <Link href="/workspace/profile" className="font-medium underline">
                Complete your profile
              </Link>
            </>
          )}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Open opportunities" value={String(open.length)} icon={<Megaphone />} tone="lime" />
        <MetricCard label="Total applicants" value={formatNumber(totalApplicants)} icon={<Users />} />
        <MetricCard label="Awaiting review" value={String(newApps.length)} icon={<Inbox />} />
        <MetricCard label="Shortlisted" value={String(shortlisted.length)} icon={<FileCheck2 />} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-w-0 rounded-3xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-base font-semibold tracking-normal">Applicants by opportunity</h2>
            <Link href="/workspace/funding" className="text-xs font-medium hover:underline">
              Analytics
            </Link>
          </div>
          {opps.length ? (
            <ul className="mt-4 space-y-3">
              {opps
                .filter((o) => o.status !== "draft")
                .map((o) => {
                  const max = Math.max(1, ...opps.map((x) => x.applicants));
                  return (
                    <li key={o.id} className="text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate">{o.title}</span>
                        <span className="shrink-0 font-semibold tabular">{formatNumber(o.applicants)}</span>
                      </div>
                      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-secondary">
                        <span
                          className="block h-full rounded-full bg-chart-2"
                          style={{ width: `${(o.applicants / max) * 100}%` }}
                        />
                      </span>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <EmptyState className="mt-4" title="No opportunities yet" />
          )}
        </section>
        <section className="rounded-3xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-base font-semibold tracking-normal">Latest applications</h2>
            <Link
              href="/workspace/applications"
              className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
            >
              All <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <ul className="mt-3 space-y-1">
            {apps.slice(0, 5).map((a) => (
              <li key={a.id}>
                <Link
                  href={`/workspace/applications/${a.id}`}
                  className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary"
                >
                  <Avatar src={a.applicantAvatar} name={a.applicantName} className="size-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{a.applicantName}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {opps.find((o) => o.id === a.opportunityId)?.title} · {relative(a.submittedAt)}
                    </span>
                  </span>
                  <StatusPill value={a.status} />
                </Link>
              </li>
            ))}
            {apps.length === 0 && <li className="p-2 text-sm text-muted-foreground">No applications yet.</li>}
          </ul>
        </section>
      </div>

      <section className="rounded-3xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-sans text-base font-semibold tracking-normal">Your opportunities</h2>
          <Link
            href="/workspace/opportunities"
            className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
          >
            Manage <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <ul className="mt-3 divide-y">
          {opps.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{o.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {opportunityTypeLabels[o.type]} · closes {formatDate(o.closesAt, "d MMM yyyy")}
                </span>
              </span>
              <span className="text-sm text-muted-foreground tabular">{formatNumber(o.applicants)} applicants</span>
              <StatusPill value={o.status} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
