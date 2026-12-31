import { BACKEND } from "@/config/backend";
import { getPublicOpportunityServer } from "@/lib/backend/orgs-server";
import { getOpportunityBySlug, opportunityTypeLabels } from "@/mocks/opportunities";
import { getInstitution } from "@/mocks/institutions";
import { opportunityValue } from "@/features/opportunities/format";
import { embedImage, ogImage, OG_SIZE, OG_TYPE } from "@/lib/og";
import { formatDate } from "@/lib/formatters";

export const alt = "An opportunity on Commonplace";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const o = slug.startsWith("ext-")
    ? null
    : BACKEND
      ? await getPublicOpportunityServer(slug)
      : getOpportunityBySlug(slug);
  if (!o || o.status === "draft" || o.status === "unpublished")
    return ogImage({ eyebrow: "Opportunities", title: "Grants, residencies and work for creators" });
  const org = o.org ?? getInstitution(o.orgId);
  const [image, avatar] = await Promise.all([embedImage(o.image), embedImage(org?.logo, 256)]);
  const value = opportunityValue(o);
  return ogImage({
    eyebrow: [opportunityTypeLabels[o.type], o.remote ? "Remote" : o.location].filter(Boolean).join(" · "),
    title: o.title,
    subtitle: [value, o.status === "open" ? `Closes ${formatDate(o.closesAt)}` : "Closed"].filter(Boolean).join(" · "),
    image,
    avatar,
    byline: org?.name,
  });
}
