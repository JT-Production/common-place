import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CalendarDays, CheckCircle2, ChevronRight, FileText, Globe2, MapPin, Users } from "lucide-react";
import { SmartImage } from "@/components/shared/smart-image";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { StatusPill } from "@/components/shared/status-badge";
import { Card } from "@/components/ui/card";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { OrgFollowButton } from "@/features/social/org-follow-button";
import { ApplyCta } from "@/features/opportunities/apply-cta";
import { LocalOpportunity } from "@/features/opportunities/local-opportunity";
import { ExternalOpportunity } from "@/features/opportunities/external-opportunity";
import { externalListings, getExternalBySlug } from "@/mocks/external-opportunities";
import { SaveOpportunityButton } from "@/features/opportunities/save-opportunity-button";
import { OpportunityCard, OriginBadge } from "@/features/opportunities/opportunity-card";
import { TrackView } from "@/features/opportunities/track-view";
import { opportunityValue } from "@/features/opportunities/format";
import { ReportDialog, ShareButton } from "@/features/raises/components/raise-actions";
import {
  getOpportunityBySlug,
  opportunitiesByOrg,
  opportunityTypeLabels,
  publicOpportunities,
} from "@/mocks/opportunities";
import { getInstitution, orgKindLabels } from "@/mocks/institutions";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";

export function generateStaticParams() {
  // External listings come from the database in production, so only the demo pre-renders them.
  return [...publicOpportunities, ...(BACKEND ? [] : externalListings)].map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const ext = BACKEND ? undefined : getExternalBySlug(slug);
  // External listings point to their original page; don't compete with it in search results.
  if (ext || slug.startsWith("ext-"))
    return { title: ext?.title ?? "Opportunity", description: ext?.summary, robots: { index: false, follow: false } };
  const o = getOpportunityBySlug(slug);
  return o ? { title: o.title, description: o.summary } : { title: "Opportunity not found" };
}

export default async function OpportunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const o = getOpportunityBySlug(slug);
  if (!o && slug.startsWith("lop-")) return <LocalOpportunity slug={slug} />;
  if (!o && slug.startsWith("ext-")) return <ExternalOpportunity slug={slug} />;
  if (!o || o.status === "draft" || o.status === "unpublished") notFound();
  const org = getInstitution(o.orgId)!;
  const more = opportunitiesByOrg(org.id)
    .filter((x) => x.id !== o.id && x.status === "open")
    .slice(0, 2);

  const facts = [
    { Icon: FileText, k: "Type", v: opportunityTypeLabels[o.type] },
    { Icon: CheckCircle2, k: o.amount ? "Amount" : "Compensation", v: opportunityValue(o) },
    { Icon: MapPin, k: "Location", v: `${o.location}${o.remote ? " · Remote OK" : ""}` },
    { Icon: CalendarDays, k: "Open", v: `${formatDate(o.opensAt, "d MMM")} – ${formatDate(o.closesAt)}` },
    { Icon: Users, k: "Applicants", v: formatNumber(o.applicants) },
  ];

  return (
    <div className="space-y-8">
      <TrackView id={o.id} />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/opportunities" className="hover:text-foreground">
          Opportunities
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="truncate text-foreground">{o.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-8">
          <header className="overflow-hidden rounded-[28px] border bg-card">
            <div className="relative h-40 bg-secondary sm:h-56">
              <SmartImage src={o.image} alt="" fill priority sizes="(max-width:1024px) 100vw, 800px" />
            </div>
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <OriginBadge item={{ origin: "commonplace" }} />
                <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-xs font-medium text-info">
                  {opportunityTypeLabels[o.type]}
                </span>
                {o.status !== "open" && <StatusPill value={o.status} />}
              </div>
              <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{o.title}</h1>
              <p className="mt-2 text-[17px] text-muted-foreground">{o.summary}</p>
              <Link
                href={`/org/${org.slug}`}
                className="mt-5 inline-flex items-center gap-3 rounded-2xl border p-2 pr-4 hover:bg-secondary"
              >
                <AuthorAvatar author={{ type: "org", name: org.name, avatar: org.logo }} className="size-10" />
                <span>
                  <span className="flex items-center gap-1 text-sm font-semibold">
                    {org.name} {org.verification === "verified" && <VerifiedBadge />}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {orgKindLabels[org.kind]} · {org.location}
                  </span>
                </span>
              </Link>
            </div>
          </header>

          <section aria-labelledby="about" className="space-y-3">
            <h2 id="about" className="text-lg font-semibold">
              About this opportunity
            </h2>
            {o.description.map((p, i) => (
              <p key={i} className="text-[15px] leading-7">
                {p}
              </p>
            ))}
          </section>

          {o.budget && (
            <section aria-labelledby="budget" className="rounded-3xl border bg-card p-5">
              <h2 id="budget" className="font-sans text-base font-semibold tracking-normal">
                Initiative budget
              </h2>
              <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                {(
                  [
                    ["Declared", o.budget.declared],
                    ["Committed", o.budget.committed],
                    ["Distributed", o.budget.distributed],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-lg font-semibold tabular">
                      {formatMoney(v, o.amount?.currency ?? "USD", { compact: true })}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">Reported by the organisation (demo figures).</p>
            </section>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <ListCard title="Eligibility" items={o.eligibility} />
            <ListCard title="Selection criteria" items={o.selectionCriteria} />
            <ListCard title="Required documents" items={o.requiredDocuments} />
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">How to apply</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{o.instructions}</p>
            </section>
          </div>

          {more.length > 0 && (
            <section>
              <h2 className="mb-4 text-lg font-semibold">More from {org.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {more.map((m) => (
                  <OpportunityCard key={m.id} opportunity={m} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="space-y-5 p-6 lg:sticky lg:top-24">
            <dl className="space-y-3">
              {facts.map(({ Icon, k, v }) => (
                <div key={k} className="flex items-start gap-3 text-sm">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <dt className="w-24 shrink-0 text-muted-foreground">{k}</dt>
                  <dd className="min-w-0 font-medium tabular">{v}</dd>
                </div>
              ))}
            </dl>
            <ApplyCta opportunity={o} />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SaveOpportunityButton opportunityId={o.id} />
                <ShareButton title={o.title} className="size-9 rounded-full" />
              </div>
              <OrgFollowButton orgId={org.id} name={org.name} className="h-9 px-3 text-xs" />
            </div>
            {o.skills && o.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t pt-4">
                {o.skills.map((s) => (
                  <span key={s} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">
                    {s}
                  </span>
                ))}
              </div>
            )}
            <p className="flex items-start gap-1.5 border-t pt-4 text-xs text-muted-foreground">
              <Globe2 className="mt-0.5 size-3.5 shrink-0" /> Posted by a verified organisation. Never pay to apply —
              report anything that asks for a fee.
            </p>
            <ReportDialog kind="opportunity" targetLabel={o.title} />
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-3xl border bg-card p-5">
      <h2 className="font-sans text-sm font-semibold tracking-normal">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {i}
          </li>
        ))}
      </ul>
    </section>
  );
}
