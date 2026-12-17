import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ApplyForm } from "@/features/opportunities/apply-form";
import { getOpportunityBySlug } from "@/mocks/opportunities";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const o = getOpportunityBySlug((await params).slug);
  return { title: o ? `Apply · ${o.title}` : "Apply" };
}

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const o = getOpportunityBySlug(slug);
  if (!o && slug.startsWith("lop-")) return <ApplyForm slug={slug} />;
  if (!o || !o.applyOnPlatform || o.status === "draft" || o.status === "unpublished") notFound();
  return <ApplyForm slug={o.slug} />;
}
