"use client";
import Link from "next/link";
import { use, useState } from "react";
import { Check, ChevronLeft, ClipboardList, ExternalLink, FileText, Star, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { NoResults } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrgData } from "@/features/workspace/use-org-data";
import { getCreator } from "@/mocks/creators";
import { formatDate } from "@/lib/formatters";
import type { ApplicationStatus } from "@/types";

export default function ReviewApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { hydrated, org, opps, apps, store } = useOrgData();
  const [note, setNote] = useState<string | null>(null);
  if (!hydrated || !org) return <Skeleton className="h-96 w-full rounded-3xl" />;
  const app = apps.find((a) => a.id === id);
  if (!app)
    return (
      <NoResults
        title="Application not found"
        action={
          <Button asChild variant="outline">
            <Link href="/workspace/applications">Back to applications</Link>
          </Button>
        }
      />
    );
  const opp = opps.find((o) => o.id === app.opportunityId)!;
  const creator = app.applicantCreatorId ? getCreator(app.applicantCreatorId) : undefined;
  const reviewNote = note ?? store.reviewNotes[app.id] ?? "";
  const final = ["accepted", "rejected", "completed", "withdrawn"].includes(app.status);

  const decide = (status: ApplicationStatus, message?: string) => {
    store.decide(app.id, status, message);
    toast(`Marked ${status.replace("_", " ")} — applicant notified (simulated)`);
  };

  return (
    <div className="space-y-6">
      <Link
        href="/workspace/applications"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Applications
      </Link>
      <PageHeader
        eyebrow={opp.title}
        title={app.applicantName}
        description={`Submitted ${formatDate(app.submittedAt)}`}
        actions={<StatusPill value={app.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-4 rounded-3xl border bg-card p-5">
            <h2 className="font-sans text-base font-semibold tracking-normal">Application</h2>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Pitch</p>
              <p className="mt-1 text-[15px]">{app.pitch}</p>
            </div>
            {app.answers.map((a) => (
              <div key={a.q}>
                <p className="text-xs font-medium text-muted-foreground">{a.q}</p>
                <p className="mt-1 text-sm">{a.a}</p>
              </div>
            ))}
            <div>
              <p className="text-xs font-medium text-muted-foreground">Documents (simulated)</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {app.documents.map((d) => (
                  <li key={d}>
                    <button
                      type="button"
                      onClick={() => toast("Document preview is simulated")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs hover:bg-secondary"
                    >
                      <FileText className="size-3.5" /> {d}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="rounded-3xl border bg-card p-5">
            <h2 className="font-sans text-base font-semibold tracking-normal">Timeline</h2>
            <ol className="relative mt-4 space-y-4 border-l pl-6">
              {app.timeline.map((t, i) => (
                <li key={i} className="relative">
                  <span className="absolute top-1 -left-[29px] size-2.5 rounded-full bg-lime ring-4 ring-card" />
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <StatusPill value={t.status} />{" "}
                    <time className="text-xs text-muted-foreground">{formatDate(t.date)}</time>
                  </p>
                  {t.note && <p className="mt-1 text-sm text-muted-foreground">{t.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-3xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <Avatar src={app.applicantAvatar} name={app.applicantName} className="size-12" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{app.applicantName}</p>
                {creator && <p className="truncate text-xs text-muted-foreground">{creator.headline}</p>}
              </div>
            </div>
            {creator && (
              <>
                {creator.skills && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {creator.skills.slice(0, 4).map((s) => (
                      <span key={s} className="rounded-full bg-secondary px-2 py-0.5 text-[11px]">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                  <Link href={`/u/${creator.username}`}>
                    <ExternalLink /> View portfolio
                  </Link>
                </Button>
              </>
            )}
          </section>

          <section className="space-y-2 rounded-3xl border bg-card p-5">
            <h2 className="mb-2 font-sans text-sm font-semibold tracking-normal">Decision</h2>
            {app.status === "withdrawn" ? (
              <p className="text-sm text-muted-foreground">The applicant withdrew.</p>
            ) : (
              <>
                {app.status === "submitted" && (
                  <Button variant="outline" className="w-full justify-start" onClick={() => decide("under_review")}>
                    <ClipboardList /> Mark under review
                  </Button>
                )}
                {!final && app.status !== "shortlisted" && (
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => decide("shortlisted", "You've been shortlisted.")}
                  >
                    <Star /> Shortlist
                  </Button>
                )}
                {!final && (
                  <ConfirmDialog
                    trigger={
                      <Button variant="lime" className="w-full justify-start">
                        <Check /> Accept
                      </Button>
                    }
                    title={`Accept ${app.applicantName}?`}
                    description="They'll be notified and can see your message. The reason is shared with the applicant."
                    confirmLabel="Accept"
                    requireReason
                    onConfirm={(r) => decide("accepted", r)}
                  />
                )}
                {!final && (
                  <ConfirmDialog
                    trigger={
                      <Button variant="outline" className="w-full justify-start text-destructive">
                        <X /> Decline
                      </Button>
                    }
                    title="Decline this application?"
                    description="Add a short, respectful note — it's shared with the applicant."
                    confirmLabel="Decline"
                    destructive
                    requireReason
                    onConfirm={(r) => decide("rejected", r)}
                  />
                )}
                {app.status === "accepted" && (
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => decide("completed", "Collaboration completed.")}
                  >
                    <Check /> Mark completed
                  </Button>
                )}
                {final && app.status !== "accepted" && (
                  <p className="text-sm text-muted-foreground">Decision recorded.</p>
                )}
              </>
            )}
          </section>

          <section className="rounded-3xl border bg-card p-5">
            <label htmlFor="review-note" className="font-sans text-sm font-semibold tracking-normal">
              Internal notes
            </label>
            <p className="text-xs text-muted-foreground">Only your team sees these.</p>
            <Textarea
              id="review-note"
              className="mt-2 min-h-24"
              value={reviewNote}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => {
                store.setReviewNote(app.id, reviewNote);
                toast("Note saved");
              }}
            >
              Save note
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
}
