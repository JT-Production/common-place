"use client";
import Link from "next/link";
import { Eye, Lock, MoreHorizontal, Pencil, Plus, RotateCcw, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useInvalidateOrg, useOrgData } from "@/features/workspace/use-org-data";
import { OrgPending } from "@/features/workspace/org-pending";
import { getSupabase } from "@/lib/supabase/client";
import { deleteOpportunity, setOpportunityStatus } from "@/lib/backend/orgs";
import { opportunityValue } from "@/features/opportunities/format";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { formatDate, formatNumber, todayIso } from "@/lib/formatters";
import type { Opportunity } from "@/types";

export default function WorkspaceOpportunities() {
  const { hydrated, org, opps, apps, store, live, error } = useOrgData();
  const invalidate = useInvalidateOrg();
  if (!hydrated || !org) return <OrgPending error={error} />;
  const today = todayIso();

  const setStatus = async (o: Opportunity, status: "draft" | "open" | "closed", msg: string) => {
    if (!live) {
      store.setOpportunityStatus(o.id, status);
      toast(`${msg} (simulated)`);
      return;
    }
    try {
      await setOpportunityStatus(getSupabase()!, o.id, status);
      toast.success(msg);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      invalidate();
    }
  };
  const remove = async (o: Opportunity) => {
    try {
      await deleteOpportunity(getSupabase()!, o.id);
      toast.success("Draft deleted");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      invalidate();
    }
  };

  const columns: Column<Opportunity>[] = [
    {
      key: "title",
      header: "Opportunity",
      cell: (o) => (
        <span className="block min-w-0">
          <span className="block truncate font-medium">{o.title}</span>
          <span className="block text-xs text-muted-foreground">{opportunityTypeLabels[o.type]}</span>
          {o.unpublishedReason && (
            <span className="mt-1 block text-xs text-destructive">
              Unpublished by Commonplace: {o.unpublishedReason}
            </span>
          )}
        </span>
      ),
      sortValue: (o) => o.title,
    },
    {
      key: "value",
      header: "Offer",
      cell: (o) => <span className="tabular">{opportunityValue(o)}</span>,
      hideOnMobile: true,
    },
    {
      key: "applicants",
      header: "Applicants",
      cell: (o) => (
        <span className="tabular">
          {formatNumber(o.applicants)}
          {!live && (
            <span className="text-xs text-muted-foreground">
              {" "}
              · {apps.filter((a) => a.opportunityId === o.id).length} in demo queue
            </span>
          )}
        </span>
      ),
      sortValue: (o) => o.applicants,
    },
    {
      key: "closes",
      header: "Closes",
      cell: (o) => formatDate(o.closesAt, "d MMM yyyy"),
      sortValue: (o) => o.closesAt,
      hideOnMobile: true,
    },
    { key: "status", header: "Status", cell: (o) => <StatusPill value={o.status} /> },
    {
      key: "actions",
      header: "",
      cell: (o) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg hover:bg-secondary"
            aria-label={`Actions for ${o.title}`}
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {(o.status === "open" || o.status === "closed") && (
              <DropdownMenuItem asChild>
                <Link href={`/opportunities/${o.slug}`}>
                  <Eye /> View public page
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href={`/workspace/applications?opportunity=${o.id}`}>
                <Eye /> Review applications
              </Link>
            </DropdownMenuItem>
            {o.status === "open" && (
              <DropdownMenuItem onSelect={() => setStatus(o, "closed", "Applications closed")}>
                <Lock /> Close applications
              </DropdownMenuItem>
            )}
            {live && o.status !== "unpublished" && (
              <DropdownMenuItem asChild>
                <Link href={`/workspace/opportunities/new?edit=${o.id}`}>
                  <Pencil /> Edit
                </Link>
              </DropdownMenuItem>
            )}
            {o.status === "open" && (
              <DropdownMenuItem onSelect={() => setStatus(o, "draft", "Moved back to drafts")}>
                <EyeOff /> Unpublish (back to draft)
              </DropdownMenuItem>
            )}
            {(o.status === "closed" || o.status === "draft" || (!live && o.status === "unpublished")) && (
              <DropdownMenuItem
                disabled={!org.canPublish || (live && o.closesAt < today)}
                onSelect={() => setStatus(o, "open", o.status === "draft" ? "Published" : "Reopened")}
              >
                <RotateCcw /> {o.status === "draft" ? "Publish" : "Reopen"}
                {live && o.closesAt < today && <span className="ml-auto text-[10px]">edit date</span>}
              </DropdownMenuItem>
            )}
            {live && o.status === "draft" && o.applicants === 0 && (
              <DropdownMenuItem className="text-destructive" onSelect={() => remove(o)}>
                <Trash2 /> Delete draft
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opportunities"
        description="Grants, sponsorships, campaigns and programmes you've posted."
        actions={
          <Button asChild variant="lime">
            <Link href="/workspace/opportunities/new">
              <Plus /> New opportunity
            </Link>
          </Button>
        }
      />
      <DataTable
        rows={opps}
        columns={columns}
        searchKeys={(o) => `${o.title} ${o.type}`}
        filters={{
          label: "Type",
          get: (o) => (o.type === "grant" || o.type === "sponsorship" ? o.type : "other"),
          options: [
            { label: "Grants", value: "grant" },
            { label: "Sponsorships", value: "sponsorship" },
            { label: "Other", value: "other" },
          ],
        }}
        mobileTitle={(o) => o.title}
        empty="No opportunities yet"
      />
    </div>
  );
}
