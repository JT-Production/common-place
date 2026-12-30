"use client";
import Link from "next/link";
import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ExternalLink, FileText, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { NoResults } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useMyApplications, useMyApplicationsReady } from "@/features/opportunities/use-my-applications";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { signedUrl, withdrawApplication } from "@/lib/backend/orgs";
import { useOpportunities } from "@/stores/opportunity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useResolveOpportunity } from "@/features/opportunities/use-resolve-opportunity";
import { getInstitution } from "@/mocks/institutions";
import { formatDate } from "@/lib/formatters";

export default function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const hydrated = useHydrated();
  const app = useMyApplications().find((a) => a.id === id);
  const decide = useOpportunities((s) => s.decide);
  const getOpportunity = useResolveOpportunity();
  const ready = useMyApplicationsReady();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (!hydrated || !ready) return <div className="mx-auto h-64 max-w-3xl animate-pulse rounded-3xl bg-secondary" />;
  if (!app)
    return (
      <NoResults
        title="Application not found"
        description="It may belong to another account."
        action={
          <Button asChild variant="outline">
            <Link href="/applications">Back to applications</Link>
          </Button>
        }
      />
    );
  const o = app.opportunity ?? getOpportunity(app.opportunityId);
  const org = o ? (o.org ?? getInstitution(o.orgId)) : undefined;
  if (!o || !org)
    return <NoResults title="Opportunity unavailable" description="It was created in a different browser." />;
  const canWithdraw = ["submitted", "under_review", "shortlisted"].includes(app.status);

  const openDoc = async (path: string) => {
    // Open the tab synchronously (popup blockers), then point it at a short-lived signed link.
    const tab = window.open("", "_blank");
    try {
      const url = await signedUrl(getSupabase()!, "application-docs", path);
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
    } catch (e) {
      tab?.close();
      toast.error(e instanceof Error ? e.message : "Couldn't open the document");
    }
  };
  const withdraw = async () => {
    if (!BACKEND) {
      decide(app.id, "withdrawn", "Withdrawn by applicant.");
      toast("Application withdrawn (simulated)");
      return;
    }
    setBusy(true);
    try {
      await withdrawApplication(getSupabase()!, app.id);
      await Promise.all(
        [["my-apps"], ["opportunity"], ["public-opps"]].map((k) => qc.invalidateQueries({ queryKey: k })),
      );
      toast("Application withdrawn", { description: `${org.name} has been told.` });
    } catch (e) {
      toast.error("Couldn't withdraw", { description: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/applications"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Applications
      </Link>
      <PageHeader
        eyebrow={org.name}
        title={o.title}
        description={`Submitted ${formatDate(app.submittedAt)}`}
        actions={
          <>
            <StatusPill value={app.status} />
            <Button asChild variant="outline" size="sm">
              <Link href={`/opportunities/${o.slug}`}>View opportunity</Link>
            </Button>
          </>
        }
      />
      {app.decisionNote && (
        <div className="rounded-2xl bg-sky p-4 text-sm text-sky-foreground">
          <p className="font-medium">Message from {org.name}</p>
          <p className="mt-1">{app.decisionNote}</p>
        </div>
      )}
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="font-sans text-base font-semibold tracking-normal">Status timeline</h2>
        <ol className="relative mt-4 space-y-5 border-l pl-6">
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
      <section className="space-y-4 rounded-3xl border bg-card p-5">
        <h2 className="font-sans text-base font-semibold tracking-normal">Your application</h2>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Pitch</p>
          <p className="mt-1 text-sm">{app.pitch}</p>
        </div>
        {app.answers.map((a) => (
          <div key={a.q}>
            <p className="text-xs font-medium text-muted-foreground">{a.q}</p>
            <p className="mt-1 text-sm">{a.a}</p>
          </div>
        ))}
        <div>
          <p className="text-xs font-medium text-muted-foreground">Documents</p>
          {app.files ? (
            app.files.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">No documents attached.</p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-2">
                {app.files.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => openDoc(f.path)}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs hover:bg-secondary"
                    >
                      <FileText className="size-3.5 shrink-0" />
                      <span className="truncate">
                        {f.label} · {f.fileName}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {app.documents.map((d) => (
                <li key={d} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
                  <FileText className="size-3.5" /> {d}
                </li>
              ))}
            </ul>
          )}
        </div>
        {app.portfolioUrl && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Portfolio link</p>
            <a
              href={app.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-1 inline-flex items-center gap-1 text-sm break-all underline"
            >
              {app.portfolioUrl} <ExternalLink className="size-3.5 shrink-0" />
            </a>
          </div>
        )}
      </section>
      {canWithdraw && (
        <ConfirmDialog
          trigger={
            <Button variant="outline" disabled={busy}>
              <Undo2 /> Withdraw application
            </Button>
          }
          title="Withdraw this application?"
          description={`${org.name} will be told you've withdrawn. You can't undo this.`}
          confirmLabel="Withdraw"
          destructive
          onConfirm={withdraw}
        />
      )}
    </div>
  );
}
