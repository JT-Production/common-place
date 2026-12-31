import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  CalendarClock,
  CalendarDays,
  ChevronRight,
  FileText,
  Info,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import { RaiseProgress } from "@/components/shared/raise-progress";
import { CreatorInline, VerifiedBadge } from "@/components/shared/creator-avatar";
import { RaiseStatusBadge } from "@/components/shared/status-badge";
import { RaiseCard } from "@/components/shared/raise-card";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RaiseMediaGallery } from "@/features/raises/components/media-gallery";
import { ContributePanelActions, ReportDialog } from "@/features/raises/components/raise-actions";
import { OwnerShareCallout, RaiseVisitTracker, ShareRaiseButton } from "@/features/raises/components/share-raise";
import { raisesService } from "@/services/raises.service";
import { recentContributionsFor } from "@/mocks/contributions";
import { getCategory } from "@/mocks/categories";
import { formatDate, formatMoney, formatNumber, relative } from "@/lib/formatters";
import { FulfilmentTracker } from "@/features/raises/components/fulfilment-tracker";
import { COMMONPLACE_FULFILMENT, PROOF_DEADLINE_DAYS, refundRules } from "@/config/fulfilment";
import { PayoutTracker } from "@/features/raises/components/payout-tracker";
import { postsByPerson } from "@/mocks/posts";
import { BACKEND } from "@/config/backend";
import { getRaiseBySlugServer, getServerSupabase } from "@/lib/backend/raises-server";
import { fetchRelatedRaises, PUBLIC_STATUSES } from "@/lib/backend/raises";
import type { RaiseWithCreator } from "@/services/types";

/** Real-DB mode reads through RLS with the visitor's session; demo mode uses the seeded world. */
const loadRaise = (slug: string): Promise<RaiseWithCreator | null> =>
  BACKEND ? getRaiseBySlugServer(slug) : raisesService.getBySlug(slug);

/**
 * Rendered per request: in real-DB mode the visitor's session decides what they can see (creators preview their
 * own Raise in review; admins see everything), and totals/updates must be fresh. Demo pages are cheap to render.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await loadRaise((await params).slug).catch(() => null);
  if (!r) return { title: "Raise not found", robots: { index: false } };
  const title = `${r.title} · ${r.creator.name}`;
  return {
    title,
    description: r.excerpt,
    alternates: { canonical: `/raises/${r.slug}` },
    // Drafts and Raises still in review are previewed by their creator only: keep them out of search.
    robots: PUBLIC_STATUSES.includes(r.status) ? undefined : { index: false, follow: false },
    openGraph: { title, description: r.excerpt, type: "article", url: `/raises/${r.slug}` },
    twitter: { card: "summary_large_image", title, description: r.excerpt },
  };
}

export default async function RaisePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const raise = await loadRaise(slug);
  if (!raise || (!BACKEND && raise.status === "draft")) notFound();
  // Not public yet (draft, in review, rejected, cancelled): only the creator and admins can load it (RLS).
  const preview = BACKEND && !PUBLIC_STATUSES.includes(raise.status);
  const tab = BACKEND ? (await searchParams).tab : undefined;
  const cat = getCategory(raise.categorySlug);
  // Contributions open in Phase 4; until then no supporter list in real-DB mode.
  const supporters = BACKEND ? [] : recentContributionsFor(raise.id, 8);
  const related = BACKEND
    ? await fetchRelatedRaises(await getServerSupabase(), raise).catch(() => [])
    : raisesService.related(raise);
  const closed = raise.status !== "active";
  /** Phase 3: live Raises can be shared and saved, but payments aren't switched on yet. */
  const opening = BACKEND && !closed;
  const breakdownTotal = raise.breakdown.reduce((a, b) => a + b.amount, 0);
  const ext = raise.extensionRequest?.status === "approved" ? raise.extensionRequest : undefined;
  const raisePosts = BACKEND ? [] : postsByPerson(raise.creatorId).filter((p) => p.raiseId === raise.id);
  const shareable = { slug: raise.slug, title: raise.title, creatorName: raise.creator.name, excerpt: raise.excerpt };

  return (
    <>
      <div>
        {!preview && BACKEND && <RaiseVisitTracker raiseId={raise.id} creatorId={raise.creatorId} />}
        {preview && (
          <div className="mb-5 flex gap-3 rounded-2xl bg-orange-soft p-4 text-sm" role="status">
            <Info className="size-5 shrink-0" />
            <p>
              <span className="font-medium">Preview — not public.</span>{" "}
              {raise.status === "pending"
                ? "This Raise is waiting for review. Only you and the Commonplace team can see it."
                : raise.status === "rejected"
                  ? "Changes were requested. Edit it from My Raises and resubmit."
                  : "Only you and the Commonplace team can see this page."}
            </p>
          </div>
        )}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
          <Link href="/raises" className="hover:text-foreground">
            Raises
          </Link>
          <ChevronRight className="size-3.5" />
          {cat && (
            <>
              <Link href={`/categories/${cat.slug}`} className="hover:text-foreground">
                {cat.name}
              </Link>
              <ChevronRight className="size-3.5" />
            </>
          )}
          <span className="truncate text-foreground">{raise.title}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <div className="min-w-0">
            <RaiseMediaGallery images={raise.gallery} title={raise.title} />

            <div className="mt-7">
              <div className="flex flex-wrap items-center gap-2">
                {cat && <Badge tone="outline">{cat.name}</Badge>}
                <RaiseStatusBadge status={raise.status} />
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" />
                  {raise.location}
                </span>
              </div>
              <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-[40px]">{raise.title}</h1>
              <p className="mt-3 text-[17px] text-muted-foreground">{raise.excerpt}</p>
            </div>

            {/* Mobile progress */}
            <Card className="mt-6 p-5 lg:hidden">
              <RaiseProgress raise={raise} size="lg" />
            </Card>

            <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border bg-card p-4">
              <CreatorInline creator={raise.creator} size="md" subtitle={`Organiser · ${raise.creator.location}`} />
              <Button asChild variant="outline" size="sm" pill>
                <Link href={`/u/${raise.creator.username}`}>View profile</Link>
              </Button>
            </div>

            {!preview && <OwnerShareCallout raise={shareable} raiseId={raise.id} creatorId={raise.creatorId} />}

            {ext && (
              <div className="mt-6 flex gap-3 rounded-2xl bg-orange-soft p-4 text-sm">
                <CalendarClock className="size-5 shrink-0" />
                <p>
                  <span className="font-medium">Deadline extended to {formatDate(ext.newDeadline)}</span> with platform
                  approval. Supporters were notified. Reason: {ext.reason}
                </p>
              </div>
            )}
            {BACKEND ? null : COMMONPLACE_FULFILMENT ? (
              raise.fulfilment &&
              raise.fulfilment.stage !== "awaiting_target" && (
                <FulfilmentTracker fulfilment={raise.fulfilment} className="mt-6" />
              )
            ) : (
              <PayoutTracker raise={raise} className="mt-6" />
            )}

            <Tabs defaultValue={tab === "updates" ? "updates" : "story"} className="mt-8">
              <TabsList>
                <TabsTrigger value="story">Story</TabsTrigger>
                <TabsTrigger value="updates">
                  Updates <span className="ml-1 text-muted-foreground tabular">{raise.updates.length}</span>
                </TabsTrigger>
                <TabsTrigger value="supporters">Supporters</TabsTrigger>
              </TabsList>

              <TabsContent value="story">
                <div className="max-w-none space-y-4 text-[15px] leading-7">
                  {raise.story.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                <section className="mt-10 rounded-2xl border bg-card p-5" aria-labelledby="need">
                  <h2 id="need" className="flex items-center gap-2 text-lg font-semibold">
                    <PackageCheck className="size-5" /> What this Raise pays for
                  </h2>
                  <p className="mt-2 text-[15px]">{raise.need.summary}</p>
                  {raise.need.substitutions && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Approved substitutions: </span>
                      {raise.need.substitutions}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">
                    {COMMONPLACE_FULFILMENT
                      ? "Specifications were captured at review. Commonplace buys approved goods from a verified partner vendor and pays them directly — the organiser doesn't receive cash for goods."
                      : `Specifications were captured at review. When funded, the money goes to the organiser, who must post a receipt or photo of the purchase within ${PROOF_DEADLINE_DAYS} days.`}
                  </p>
                  {raise.evidence && raise.evidence.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {raise.evidence.map((e) => (
                        <span
                          key={e.name}
                          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
                        >
                          <FileText className="size-3.5" /> {e.name}
                          <span className="text-muted-foreground">· {e.kind}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </section>
                <section className="mt-10" aria-labelledby="breakdown">
                  <h2 id="breakdown" className="text-lg font-semibold">
                    Itemised breakdown
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Approved at review. Totals {formatMoney(breakdownTotal, raise.currency)}.
                  </p>
                  <ul className="mt-4 divide-y rounded-2xl border bg-card">
                    {raise.breakdown.map((b) => {
                      const pct = Math.round((b.amount / breakdownTotal) * 100);
                      return (
                        <li key={b.label} className="flex items-center gap-4 p-4">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{b.label}</p>
                            {b.spec && <p className="text-xs text-muted-foreground">{b.spec}</p>}
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                              <div className="h-full rounded-full bg-chart-2" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold tabular">{formatMoney(b.amount, raise.currency)}</p>
                            <p className="text-xs text-muted-foreground tabular">{pct}%</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
                {raise.tags.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2">
                    {raise.tags.map((t) => (
                      <Link key={t} href={`/raises?q=${encodeURIComponent(t)}`}>
                        <Badge>#{t}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="updates">
                {raisePosts.length > 0 && (
                  <p className="mb-4 text-sm text-muted-foreground">
                    {raisePosts.length} related {raisePosts.length === 1 ? "post" : "posts"} in the feed —{" "}
                    {raisePosts.map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && ", "}
                        <Link href={`/posts/${p.id}`} className="font-medium text-foreground underline">
                          {formatDate(p.date, "d MMM")}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
                {raise.updates.length === 0 ? (
                  <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    No updates yet. Supporters will be notified when the organiser posts one.
                  </p>
                ) : (
                  <ol className="relative space-y-6 border-l pl-6">
                    {raise.updates.map((u) => (
                      <li key={u.id} className="relative">
                        <span className="absolute top-1.5 -left-[29px] size-2.5 rounded-full bg-lime ring-4 ring-background" />
                        <time className="text-xs text-muted-foreground">{formatDate(u.date)}</time>
                        <h3 className="mt-1 font-sans text-base font-semibold tracking-normal">{u.title}</h3>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">{u.body}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </TabsContent>

              <TabsContent value="supporters">
                {supporters.length === 0 ? (
                  <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    Be the first to support this Raise.
                  </p>
                ) : (
                  <>
                    <p className="mb-3 text-sm text-muted-foreground">
                      Showing recent supporters. Names and amounts follow each supporter&apos;s privacy choice.
                    </p>
                    <ul className="divide-y rounded-2xl border bg-card">
                      {supporters.map((s) => (
                        <li key={s.id} className="flex items-start gap-3 p-4">
                          <Avatar src={s.contributorAvatar} name={s.contributorName} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm">
                              <span className="font-medium">{s.contributorName}</span>{" "}
                              <span className="text-muted-foreground">· {relative(s.date)}</span>
                            </p>
                            {s.message && <p className="mt-0.5 text-sm text-muted-foreground">“{s.message}”</p>}
                          </div>
                          <span className="text-sm font-semibold tabular">
                            {s.hideAmount ? (
                              <span className="text-muted-foreground">Hidden</span>
                            ) : (
                              formatMoney(s.amount, s.currency)
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </TabsContent>
            </Tabs>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3.5" /> Created {formatDate(raise.createdAt)}
                <>
                  {" "}
                  · {raise.status === "active" ? "Ends" : "Deadline"} {formatDate(ext?.newDeadline ?? raise.deadline)}
                </>
              </span>
              <ReportDialog targetLabel={raise.title} target={BACKEND ? { type: "raise", id: raise.id } : undefined} />
            </div>
          </div>

          {/* Sticky contribution panel */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              <Card className="p-6">
                <RaiseProgress raise={raise} size="lg" />
                <div className="mt-6">
                  <ContributePanelActions
                    raiseId={raise.id}
                    currency={raise.currency}
                    disabled={closed}
                    opening={opening}
                  />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="size-3.5" /> {formatNumber(raise.contributors)} people supported
                  </p>
                  {!preview && <ShareRaiseButton raise={shareable} />}
                </div>
              </Card>
              <Card className="p-5">
                <div className="flex items-center gap-3">
                  <Avatar src={raise.creator.avatar} name={raise.creator.name} className="size-11" />
                  <div>
                    <p className="flex items-center gap-1 text-sm font-semibold">
                      {raise.creator.name}
                      {raise.creator.verified && <VerifiedBadge />}
                    </p>
                    <p className="text-xs text-muted-foreground">{raise.creator.headline}</p>
                  </div>
                </div>
                <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{raise.creator.bio}</p>
              </Card>
              <Card className="p-5 text-sm">
                <p className="font-semibold">
                  {raise.fundingModel === "flexible" ? "Flexible funding" : "Fixed target"}
                </p>
                <p className="mt-1 text-muted-foreground">
                  {raise.fundingModel === "flexible"
                    ? `Approved partial outcome: ${raise.flexibleOutcome ?? "disclosed at review."}`
                    : `If the target isn't reached by ${formatDate(ext?.newDeadline ?? raise.deadline)}, every contribution is refunded.`}
                </p>
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium">When refunds happen</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                    {refundRules.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </details>
              </Card>
              <div className="flex gap-3 rounded-2xl bg-sky p-4 text-sm text-sky-foreground">
                <ShieldCheck className="size-5 shrink-0" />
                <p>
                  Reviewed before publishing. Totals come from completed payments, not pledges.{" "}
                  <Link href="/trust-safety" className="font-medium underline">
                    How we protect supporters
                  </Link>
                </p>
              </div>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" /> Contributions fund the stated need and don&apos;t give
                ownership or financial return.
              </p>
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-20">
            <h2 className="mb-5 text-2xl font-semibold tracking-tight">You might also like</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <RaiseCard key={r.id} raise={r} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile sticky CTA — sits above content with safe-area padding */}
      <div className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),12px)+68px)] z-30 px-4 lg:hidden">
        <div className="mx-auto flex max-w-sm items-center gap-2 rounded-full border bg-background/95 p-1.5 shadow-lg backdrop-blur">
          {!preview && <ShareRaiseButton raise={shareable} className="size-11 shrink-0 rounded-full" />}
          <Button
            asChild={!closed && !opening}
            variant="lime"
            pill
            className="h-11 flex-1"
            disabled={closed || opening}
          >
            {closed ? (
              <span>Raise closed</span>
            ) : opening ? (
              <span>Contributions opening soon</span>
            ) : (
              <Link href={`/contribute/${raise.id}`}>Contribute now</Link>
            )}
          </Button>
        </div>
      </div>
      <div className="h-20 lg:hidden" aria-hidden />
    </>
  );
}
