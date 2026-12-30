import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ApplyForm } from "@/features/opportunities/apply-form";
import { DbApplyForm } from "@/features/opportunities/db-apply-form";
import { getOpportunityBySlug } from "@/mocks/opportunities";
import { getPublicOpportunityServer } from "@/lib/backend/orgs-server";
import { BACKEND } from "@/config/backend";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const o = BACKEND ? await getPublicOpportunityServer(slug) : getOpportunityBySlug(slug);
  return { title: o ? `Apply · ${o.title}` : "Apply", robots: { index: false } };
}

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Real mode: the form reads the opportunity with the applicant's session and explains why they can't apply.
  if (BACKEND) return <DbApplyForm slug={slug} />;
  const o = getOpportunityBySlug(slug);
  if (!o && slug.startsWith("lop-")) return <ApplyForm slug={slug} />;
  if (!o || !o.applyOnPlatform || o.status === "draft" || o.status === "unpublished") notFound();
  return <ApplyForm slug={o.slug} />;
}
