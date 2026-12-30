import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LocalOpportunity } from "@/features/opportunities/local-opportunity";
import { ExternalOpportunity } from "@/features/opportunities/external-opportunity";
import { OpportunityDetail } from "@/features/opportunities/opportunity-detail";
import { DbOpportunityPreview } from "@/features/opportunities/db-opportunity-preview";
import { externalListings, getExternalBySlug } from "@/mocks/external-opportunities";
import { getOpportunityBySlug, opportunitiesByOrg, publicOpportunities } from "@/mocks/opportunities";
import { getInstitution } from "@/mocks/institutions";
import { getOrgOpportunitiesServer, getPublicOpportunityServer } from "@/lib/backend/orgs-server";
import { BACKEND } from "@/config/backend";

// Real mode renders on first visit and refreshes every minute (applicant counts, closing state).
export const revalidate = 60;

export function generateStaticParams() {
  // Real opportunities and external listings come from the database, so only the demo pre-renders.
  return BACKEND ? [] : [...publicOpportunities, ...externalListings].map((o) => ({ slug: o.slug }));
}

async function lookup(slug: string) {
  if (!BACKEND) return getOpportunityBySlug(slug) ?? null;
  if (slug.startsWith("ext-") || slug.startsWith("lop-")) return null;
  return getPublicOpportunityServer(slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const ext = BACKEND ? undefined : getExternalBySlug(slug);
  // External listings point to their original page; don't compete with it in search results.
  if (ext || slug.startsWith("ext-"))
    return { title: ext?.title ?? "Opportunity", description: ext?.summary, robots: { index: false, follow: false } };
  const o = await lookup(slug);
  if (!o) return { title: "Opportunity", robots: { index: false } };
  const org = o.org ?? getInstitution(o.orgId);
  const title = org ? `${o.title} · ${org.name}` : o.title;
  return {
    title,
    description: o.summary,
    alternates: { canonical: `/opportunities/${o.slug}` },
    openGraph: { title, description: o.summary, type: "article", url: `/opportunities/${o.slug}` },
    twitter: { card: "summary_large_image", title, description: o.summary },
  };
}

export default async function OpportunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug.startsWith("ext-")) return <ExternalOpportunity slug={slug} />;
  const o = await lookup(slug);
  if (!o && slug.startsWith("lop-") && !BACKEND) return <LocalOpportunity slug={slug} />;
  // Drafts and unpublished opportunities aren't public: owners and admins see them via their own session.
  if (!o) return BACKEND ? <DbOpportunityPreview slug={slug} /> : notFound();
  if (o.status === "draft" || o.status === "unpublished") notFound();
  const org = o.org ?? getInstitution(o.orgId);
  if (!org) notFound();
  const siblings = BACKEND ? await getOrgOpportunitiesServer(org.id) : opportunitiesByOrg(org.id);
  const more = siblings.filter((x) => x.id !== o.id && x.status === "open").slice(0, 2);
  return <OpportunityDetail o={o} org={org} more={more} />;
}
