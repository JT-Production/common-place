"use client";
import Link from "next/link";
import { BarChart3, Eye, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SmartImage } from "@/components/shared/smart-image";
import { RaiseStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { useMyData } from "@/features/dashboard/use-my-data";
import { useDraft } from "@/stores/draft-store";
import { daysLeft, formatMoney, formatNumber, percent, relative } from "@/lib/formatters";
import type { RaiseStatus } from "@/types";
import { BACKEND } from "@/config/backend";
import type { LiveRaise } from "@/lib/backend/raises";

const tabs: { v: RaiseStatus | "all"; label: string }[] = [
  { v: "all", label: "All" },
  { v: "active", label: "Active" },
  { v: "draft", label: "Drafts" },
  { v: "pending", label: "In review" },
  ...(BACKEND ? [{ v: "rejected" as const, label: "Changes needed" }] : []),
  { v: "completed", label: "Funded" },
  { v: "unsuccessful", label: "Ended" },
];

export default function MyRaisesPage() {
  const { myRaises } = useMyData();
  const localDraft = useDraft();
  return (
    <div>
      <PageHeader
        title="My Raises"
        description="Manage, track and update everything you've created."
        actions={
          <Button asChild variant="lime">
            <Link href="/create-raise">
              <Plus /> New Raise
            </Link>
          </Button>
        }
      />
      {!BACKEND && localDraft.savedAt && localDraft.draft.title && (
        <Link
          href="/create-raise"
          className="mt-6 flex items-center gap-3 rounded-2xl border border-dashed bg-card p-4 hover:bg-secondary"
        >
          <Pencil className="size-4 text-muted-foreground" />
          <span className="flex-1 text-sm">
            <span className="font-medium">Unsubmitted draft:</span> {localDraft.draft.title}{" "}
            <span className="text-muted-foreground">· saved {relative(localDraft.savedAt)}</span>
          </span>
          <span className="text-sm font-medium">Resume</span>
        </Link>
      )}
      <Tabs defaultValue="all" className="mt-6">
        <TabsList className="no-scrollbar max-w-full overflow-x-auto">
          {tabs.map((t) => (
            <TabsTrigger key={t.v} value={t.v}>
              {t.label}{" "}
              <span className="ml-1 text-xs text-muted-foreground tabular">
                {t.v === "all" ? myRaises.length : myRaises.filter((r) => r.status === t.v).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((t) => {
          const list = t.v === "all" ? myRaises : myRaises.filter((r) => r.status === t.v);
          return (
            <TabsContent key={t.v} value={t.v}>
              {list.length === 0 ? (
                <EmptyState
                  title={`No ${t.label.toLowerCase()} Raises`}
                  action={
                    <Button asChild variant="outline">
                      <Link href="/create-raise">Create a Raise</Link>
                    </Button>
                  }
                />
              ) : (
                <ul className="space-y-3">
                  {list.map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-col gap-4 rounded-3xl border bg-card p-3 sm:flex-row sm:items-center"
                    >
                      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-2xl sm:aspect-[4/3] sm:w-36">
                        <SmartImage src={r.image} alt="" fill sizes="160px" />
                      </div>
                      <div className="min-w-0 flex-1 px-1">
                        <div className="flex items-center gap-2">
                          <RaiseStatusBadge status={r.status} />
                          {r.status === "active" && (
                            <span className="text-xs text-muted-foreground">
                              {daysLeft(r.deadline) ?? "∞"} days left
                            </span>
                          )}
                        </div>
                        <h2 className="mt-2 truncate font-sans text-base font-semibold tracking-normal">
                          {r.title || "Untitled draft"}
                        </h2>
                        {r.status === "rejected" && (r as LiveRaise).rejectReason && (
                          <p className="mt-1 line-clamp-2 text-xs text-destructive">
                            Reviewer: {(r as LiveRaise).rejectReason}
                          </p>
                        )}
                        <div className="mt-3 flex max-w-md items-center gap-3">
                          <Progress value={percent(r.raised, r.goal)} />
                          <span className="shrink-0 text-xs font-medium tabular">{percent(r.raised, r.goal)}%</span>
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground tabular">
                          {formatMoney(r.raised, r.currency)} of {formatMoney(r.goal, r.currency)} ·{" "}
                          {formatNumber(r.contributors)} supporters
                        </p>
                      </div>
                      <div className="flex gap-2 px-1 pb-1 sm:flex-col sm:pb-0 lg:flex-row">
                        {r.status === "draft" || (BACKEND && r.status === "rejected") ? (
                          <Button asChild size="sm">
                            <Link href={BACKEND ? `/create-raise?edit=${r.id}` : "/create-raise"}>
                              <Pencil /> {r.status === "rejected" ? "Edit & resubmit" : "Continue"}
                            </Link>
                          </Button>
                        ) : (
                          <>
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/my-raises/${r.id}`}>
                                <BarChart3 /> Manage
                              </Link>
                            </Button>
                            <Button asChild size="sm" variant="ghost">
                              <Link href={r.status === "pending" ? `/my-raises/${r.id}` : `/raises/${r.slug}`}>
                                <Eye /> {r.status === "pending" ? "Preview" : "View"}
                              </Link>
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
