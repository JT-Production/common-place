"use client";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/headers";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusPill } from "@/components/shared/status-badge";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrgData } from "@/features/workspace/use-org-data";
import { formatDate } from "@/lib/formatters";
import type { Application } from "@/types";

export default function WorkspaceApplicationsPage() {
  return (
    <Suspense>
      <WorkspaceApplications />
    </Suspense>
  );
}

function WorkspaceApplications() {
  const { hydrated, org, opps, apps } = useOrgData();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const oppFilter = params.get("opportunity") ?? "";
  if (!hydrated || !org) return <Skeleton className="h-96 w-full rounded-3xl" />;
  const rows = oppFilter ? apps.filter((a) => a.opportunityId === oppFilter) : apps;
  const title = (id: string) => opps.find((o) => o.id === id)?.title ?? "—";

  const columns: Column<Application>[] = [
    {
      key: "applicant",
      header: "Applicant",
      cell: (a) => (
        <Link href={`/workspace/applications/${a.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
          <Avatar src={a.applicantAvatar} name={a.applicantName} className="size-8" />
          <span className="truncate font-medium">{a.applicantName}</span>
        </Link>
      ),
      sortValue: (a) => a.applicantName,
    },
    {
      key: "opp",
      header: "Opportunity",
      cell: (a) => <span className="line-clamp-1">{title(a.opportunityId)}</span>,
      hideOnMobile: true,
    },
    {
      key: "date",
      header: "Submitted",
      cell: (a) => formatDate(a.submittedAt, "d MMM yyyy"),
      sortValue: (a) => a.submittedAt,
    },
    { key: "status", header: "Status", cell: (a) => <StatusPill value={a.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Review, shortlist and decide. Applicants see status changes in their dashboard."
      />
      <select
        value={oppFilter}
        onChange={(e) => router.replace(e.target.value ? `${pathname}?opportunity=${e.target.value}` : pathname)}
        aria-label="Filter by opportunity"
        className="h-10 max-w-full rounded-full border bg-card px-4 text-sm"
      >
        <option value="">All opportunities</option>
        {opps
          .filter((o) => o.applyOnPlatform)
          .map((o) => (
            <option key={o.id} value={o.id}>
              {o.title}
            </option>
          ))}
      </select>
      <DataTable
        rows={rows}
        columns={columns}
        searchKeys={(a) => `${a.applicantName} ${a.pitch}`}
        filters={{
          label: "Status",
          get: (a) => a.status,
          options: ["submitted", "under_review", "shortlisted", "accepted", "rejected", "completed", "withdrawn"].map(
            (s) => ({
              label: s.replace("_", " "),
              value: s,
            }),
          ),
        }}
        mobileTitle={(a) => (
          <Link href={`/workspace/applications/${a.id}`} className="hover:underline">
            {a.applicantName}
          </Link>
        )}
        empty="No applications yet"
      />
      <p className="text-xs text-muted-foreground">
        The demo queue holds a sample of applications; totals on opportunity cards include applicants not seeded here.
      </p>
    </div>
  );
}
