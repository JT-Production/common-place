import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/shared/smart-image";
import { CreatorInline } from "@/components/shared/creator-avatar";
import { RaiseStatusBadge, StatusPill } from "@/components/shared/status-badge";
import { RaiseReviewActions } from "@/features/admin/admin-tables";
import { raisesService } from "@/services/raises.service";
import { users } from "@/mocks/users";
import { reports } from "@/mocks/admin";
import { getCategory } from "@/mocks/categories";
import { formatDate, formatMoney } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { getRaiseByIdServer, getServerSupabase } from "@/lib/backend/raises-server";
import { fetchRaiseAudit, type LiveRaise } from "@/lib/backend/raises";
import { EvidenceList, LiveRaiseReviewActions } from "@/features/admin/admin-raises-live";

export const metadata = { title: "Raise review" };

export default async function RaiseReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Real-DB mode: admins can read every Raise and its private evidence through RLS.
  const raise = BACKEND ? await getRaiseByIdServer(id) : await raisesService.getById(id);
  if (!raise) notFound();
  const live = BACKEND ? (raise as LiveRaise) : null;
  const audit = live ? await fetchRaiseAudit(await getServerSupabase(), raise.id) : [];
  const owner = BACKEND ? undefined : users.find((u) => u.creatorId === raise.creatorId);
  const breakdownTotal = raise.breakdown.reduce((a, b) => a + b.amount, 0);
  const related = BACKEND ? [] : reports.filter((r) => r.targetId === raise.id);
  const checks = [
    { ok: raise.title.length >= 10, t: "Clear, specific title" },
    { ok: raise.story.join(" ").length >= 120, t: "Story explains purpose and plan" },
    {
      ok: breakdownTotal === raise.goal,
      t: `Breakdown matches target (${formatMoney(breakdownTotal, raise.currency)} / ${formatMoney(raise.goal, raise.currency)})`,
    },
    BACKEND
      ? {
          ok: raise.creator.verified,
          t: raise.creator.verified
            ? "Creator identity verified"
            : "Identity not verified yet (required before payout, not to publish)",
        }
      : { ok: owner?.verification === "verified", t: "Creator identity verified" },
    { ok: raise.gallery.length > 0, t: "Has media" },
    ...(live ? [{ ok: live.evidenceItems.length > 0, t: `Evidence attached (${live.evidenceItems.length})` }] : []),
    ...(live
      ? [
          {
            ok: !!raise.deadline && raise.deadline > new Date().toISOString().slice(0, 10),
            t: `Deadline ${raise.deadline ? formatDate(raise.deadline) : "missing"}`,
          },
        ]
      : []),
    ...(BACKEND ? [] : [{ ok: related.length === 0, t: "No open reports" }]),
  ];
  return (
    <div className="space-y-6">
      <Link
        href="/admin/raises"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Raises
      </Link>
      <PageHeader
        title={raise.title}
        description={`${getCategory(raise.categorySlug)?.name ?? "Uncategorised"} · submitted ${formatDate((raise as LiveRaise).submittedAt ?? raise.createdAt)}`}
        actions={
          <Button asChild variant="outline">
            <Link href={`/raises/${raise.slug}`} target="_blank">
              <ExternalLink /> Public view
            </Link>
          </Button>
        }
      />
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Current status:</span>
        <RaiseStatusBadge status={raise.status} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div className="relative aspect-[16/9] overflow-hidden rounded-3xl">
            <SmartImage src={raise.image} alt="" fill sizes="800px" />
          </div>
          <Card className="p-6">
            <h2 className="font-sans text-base font-semibold tracking-normal">Summary</h2>
            <p className="mt-2 text-sm text-muted-foreground">{raise.excerpt}</p>
            <h2 className="mt-6 font-sans text-base font-semibold tracking-normal">Story</h2>
            <div className="mt-2 space-y-3 text-sm leading-6">
              {raise.story.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <h2 className="mt-6 font-sans text-base font-semibold tracking-normal">Funding breakdown</h2>
            <ul className="mt-2 divide-y text-sm">
              {raise.breakdown.map((b) => (
                <li key={b.label} className="flex justify-between py-2">
                  <span>{b.label}</span>
                  <span className="font-medium tabular">{formatMoney(b.amount, raise.currency)}</span>
                </li>
              ))}
            </ul>
          </Card>
          {live && (
            <Card className="p-6">
              <h2 className="font-sans text-base font-semibold tracking-normal">Need</h2>
              <p className="mt-2 text-sm text-muted-foreground">{raise.need.summary || "—"}</p>
              {raise.need.substitutions && (
                <p className="mt-2 text-sm">
                  <span className="text-muted-foreground">Accepted substitutions:</span> {raise.need.substitutions}
                </p>
              )}
              <p className="mt-2 text-sm">
                <span className="text-muted-foreground">Funding:</span>{" "}
                {raise.fundingModel === "fixed" ? "Fixed target" : `Flexible — ${raise.flexibleOutcome ?? ""}`} ·{" "}
                {formatMoney(raise.goal, raise.currency)} · ends {raise.deadline ? formatDate(raise.deadline) : "—"}
              </p>
              <h2 className="mt-6 mb-2 font-sans text-base font-semibold tracking-normal">Evidence (private)</h2>
              <EvidenceList items={live.evidenceItems} />
            </Card>
          )}
          {live && (
            <Card className="p-6">
              <h2 className="font-sans text-base font-semibold tracking-normal">Audit trail</h2>
              {audit.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">No events yet.</p>
              ) : (
                <ol className="mt-3 space-y-2 text-sm">
                  {audit.map((a) => (
                    <li key={a.id} className="flex flex-wrap gap-x-2">
                      <span className="font-medium">{a.action.replace("raise.", "").replace("_", " ")}</span>
                      <span className="text-muted-foreground">
                        by {a.actorName} · {formatDate(a.created_at, "d MMM yyyy, HH:mm")}
                      </span>
                      {a.reason && <span className="w-full text-muted-foreground">“{a.reason}”</span>}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}
        </div>
        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Decision</h2>
            {BACKEND ? (
              <LiveRaiseReviewActions id={raise.id} status={raise.status} />
            ) : (
              <RaiseReviewActions id={raise.id} title={raise.title} />
            )}
            {live?.rejectReason && (
              <p className="mt-3 rounded-xl bg-secondary p-3 text-xs">
                <span className="font-medium">Last note to creator:</span> {live.rejectReason}
              </p>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              {BACKEND
                ? "Decisions require confirmation, notify the creator and are written to the audit log."
                : "Decisions require confirmation and are written to the audit log. Simulated — not persisted."}
            </p>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Review checklist</h2>
            <ul className="space-y-2.5 text-sm">
              {checks.map((c) => (
                <li key={c.t} className="flex gap-2">
                  {c.ok ? (
                    <CheckCircle2 className="size-4 shrink-0 text-success" />
                  ) : (
                    <AlertCircle className="size-4 shrink-0 text-warning" />
                  )}
                  <span>{c.t}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Creator</h2>
            <CreatorInline creator={raise.creator} size="md" subtitle={raise.creator.location} link={false} />
            {owner && (
              <div className="mt-4 flex flex-wrap gap-2">
                <StatusPill value={owner.verification} />
                <StatusPill value={owner.status} />
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/admin/users/${owner.id}`}>Open user</Link>
                </Button>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
