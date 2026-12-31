import { BACKEND } from "@/config/backend";
import { getPublicOrgServer } from "@/lib/backend/orgs-server";
import { getInstitutionBySlug, orgKindLabels } from "@/mocks/institutions";
import { embedImage, ogImage, OG_SIZE, OG_TYPE } from "@/lib/og";

export const alt = "An organisation on Commonplace";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = BACKEND ? await getPublicOrgServer(slug) : getInstitutionBySlug(slug);
  if (!org) return ogImage({ eyebrow: "Organisations", title: "Organisations backing creators" });
  const [image, avatar] = await Promise.all([embedImage(org.cover), embedImage(org.logo, 256)]);
  return ogImage({
    eyebrow:
      org.verification === "verified" ? `Verified ${orgKindLabels[org.kind].toLowerCase()}` : orgKindLabels[org.kind],
    title: org.name,
    subtitle: org.tagline || org.description,
    image,
    avatar,
    byline: org.location || undefined,
  });
}
