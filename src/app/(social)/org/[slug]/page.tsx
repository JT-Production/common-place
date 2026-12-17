import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CalendarDays, Globe, Mail, MapPin, ShieldAlert } from "lucide-react";
import { SmartImage } from "@/components/shared/smart-image";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { EmptyState } from "@/components/shared/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { OrgFollowButton } from "@/features/social/org-follow-button";
import { PostCard } from "@/features/social/post-card";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import { SocialLinks } from "@/features/profile/social-links";
import { ReportDialog, ShareButton } from "@/features/raises/components/raise-actions";
import { getInstitutionBySlug, institutions, orgKindLabels } from "@/mocks/institutions";
import { opportunitiesByOrg } from "@/mocks/opportunities";
import { postsByOrg } from "@/mocks/posts";
import { creators } from "@/mocks/creators";
import { formatDate, formatNumber } from "@/lib/formatters";

export function generateStaticParams() {
  return institutions.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const o = getInstitutionBySlug((await params).slug);
  return o ? { title: o.name, description: o.tagline } : { title: "Organisation not found" };
}

export default async function OrgPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = getInstitutionBySlug(slug);
  if (!org) notFound();
  const opps = opportunitiesByOrg(org.id).filter((o) => o.status === "open" || o.status === "closed");
  const open = opps.filter((o) => o.status === "open");
  const closed = opps.filter((o) => o.status === "closed");
  const orgPosts = postsByOrg(org.id);
  const collaborators = creators.filter((c) => c.collaborations?.some((x) => x.orgId === org.id));

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border bg-card">
        <div className="relative h-36 bg-secondary sm:h-52">
          <SmartImage src={org.cover} alt="" fill priority sizes="(max-width:1280px) 100vw, 1240px" />
        </div>
        <div className="px-5 pb-6 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <AuthorAvatar
              author={{ type: "org", name: org.name, avatar: org.logo }}
              className="-mt-10 size-20 text-lg ring-4 ring-card sm:size-24"
            />
            <div className="flex items-center gap-2 pt-3">
              <OrgFollowButton orgId={org.id} name={org.name} />
              <ShareButton title={org.name} className="size-10 rounded-full" />
            </div>
          </div>
          <h1 className="mt-4 flex items-center gap-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {org.name} {org.verification === "verified" && <VerifiedBadge className="[&_svg]:size-5" />}
          </h1>
          <p className="text-sm text-muted-foreground">
            {orgKindLabels[org.kind]} · {org.industry}
          </p>
          <p className="mt-2 text-[15px] font-medium">{org.tagline}</p>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{org.description}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" /> {org.location}
            </span>
            <a
              href={org.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              <Globe className="size-4" /> Website
            </a>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-4" /> Joined {formatDate(org.joinedAt, "MMM yyyy")}
            </span>
            <span className="tabular">
              <span className="font-semibold text-foreground">{formatNumber(org.followers, true)}</span> followers
            </span>
          </p>
          {org.socials.length > 0 && (
            <div className="mt-4">
              <SocialLinks links={org.socials} />
            </div>
          )}
          {org.verification !== "verified" && (
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-sm">
              <ShieldAlert className="size-4 shrink-0" /> Verification in progress. This organisation can&apos;t publish
              opportunities until it&apos;s verified.
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Tabs defaultValue="opportunities" className="min-w-0">
          <TabsList>
            <TabsTrigger value="opportunities">
              Opportunities <span className="ml-1 text-muted-foreground tabular">{open.length}</span>
            </TabsTrigger>
            <TabsTrigger value="posts">Posts</TabsTrigger>
          </TabsList>
          <TabsContent value="opportunities" className="space-y-6">
            {opps.length === 0 ? (
              <EmptyState title="No opportunities yet" description="Follow to hear when they post one." />
            ) : (
              <>
                {open.length > 0 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {open.map((o) => (
                      <OpportunityCard key={o.id} opportunity={o} />
                    ))}
                  </div>
                )}
                {closed.length > 0 && (
                  <section>
                    <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
                      Past opportunities
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {closed.map((o) => (
                        <OpportunityCard key={o.id} opportunity={o} />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </TabsContent>
          <TabsContent value="posts" className="space-y-4">
            {orgPosts.length === 0 ? (
              <EmptyState title="No posts yet" />
            ) : (
              orgPosts.map((p) => <PostCard key={p.id} post={p} />)
            )}
          </TabsContent>
        </Tabs>
        <aside className="space-y-4">
          <section className="rounded-3xl border bg-card p-5">
            <h2 className="font-sans text-sm font-semibold tracking-normal">Mission</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{org.mission}</p>
            <a
              href={`mailto:${org.contactEmail}`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
            >
              <Mail className="size-4" /> {org.contactEmail}
            </a>
          </section>
          {collaborators.length > 0 && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Creators they&apos;ve worked with</h2>
              <ul className="mt-3 space-y-2">
                {collaborators.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/u/${c.username}`}
                      className="flex items-center gap-2 rounded-xl p-1.5 text-sm hover:bg-secondary"
                    >
                      <AuthorAvatar author={{ type: "person", name: c.name, avatar: c.avatar }} className="size-8" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{c.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {c.collaborations!.find((x) => x.orgId === org.id)?.title}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="px-2">
            <ReportDialog kind="organisation" targetLabel={org.name} />
          </div>
        </aside>
      </div>
    </div>
  );
}
