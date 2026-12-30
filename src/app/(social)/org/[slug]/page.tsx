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
import { BACKEND } from "@/config/backend";
import { getOrgFollowerCountServer, getOrgOpportunitiesServer, getPublicOrgServer } from "@/lib/backend/orgs-server";
import type { Institution, Opportunity } from "@/types";

export const revalidate = 60;

/** Demo: mocks. Real mode: the organisation and its published opportunities, read anonymously. */
async function load(slug: string): Promise<{
  org: Institution;
  opps: Opportunity[];
  followers: number;
} | null> {
  if (!BACKEND) {
    const org = getInstitutionBySlug(slug);
    return org ? { org, opps: opportunitiesByOrg(org.id), followers: org.followers } : null;
  }
  const org = await getPublicOrgServer(slug);
  if (!org) return null;
  const [opps, followers] = await Promise.all([getOrgOpportunitiesServer(org.id), getOrgFollowerCountServer(org.id)]);
  return { org, opps, followers };
}

export function generateStaticParams() {
  return BACKEND ? [] : institutions.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const o = (await load((await params).slug))?.org;
  if (!o) return { title: "Organisation not found", robots: { index: false } };
  const description = o.tagline || o.description.slice(0, 160);
  return {
    title: o.name,
    description,
    alternates: { canonical: `/org/${o.slug}` },
    openGraph: { title: o.name, description, url: `/org/${o.slug}` },
    twitter: { card: "summary_large_image", title: o.name, description },
  };
}

export default async function OrgPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { org, followers } = data;
  const opps = data.opps.filter((o) => o.status === "open" || o.status === "closed");
  const open = opps.filter((o) => o.status === "open");
  const closed = opps.filter((o) => o.status === "closed");
  // Organisation posts aren't stored as org-authored in the database yet, so real mode shows opportunities only.
  const orgPosts = BACKEND ? [] : postsByOrg(org.id);
  const collaborators = BACKEND ? [] : creators.filter((c) => c.collaborations?.some((x) => x.orgId === org.id));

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
            {orgKindLabels[org.kind]}
            {org.industry && ` · ${org.industry}`}
          </p>
          {org.tagline && <p className="mt-2 text-[15px] font-medium">{org.tagline}</p>}
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{org.description}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {org.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" /> {org.location}
              </span>
            )}
            {org.website && (
              <a
                href={org.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                <Globe className="size-4" /> Website
              </a>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-4" /> Joined {formatDate(org.joinedAt, "MMM yyyy")}
            </span>
            <span className="tabular">
              <span className="font-semibold text-foreground">{formatNumber(followers, true)}</span> followers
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
            {!BACKEND && <TabsTrigger value="posts">Posts</TabsTrigger>}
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
          {(org.mission || org.contactEmail) && (
            <section className="rounded-3xl border bg-card p-5">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Mission</h2>
              {org.mission && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{org.mission}</p>}
              {org.contactEmail && (
                <a
                  href={`mailto:${org.contactEmail}`}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium break-all hover:underline"
                >
                  <Mail className="size-4 shrink-0" /> {org.contactEmail}
                </a>
              )}
            </section>
          )}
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
