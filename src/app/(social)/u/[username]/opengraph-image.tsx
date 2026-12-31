import { BACKEND } from "@/config/backend";
import { getPublicProfileServer } from "@/lib/backend/orgs-server";
import { getCreatorByUsername } from "@/mocks/creators";
import { embedImage, ogImage, OG_SIZE, OG_TYPE } from "@/lib/og";

export const alt = "A creator on Commonplace";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const username = decodeURIComponent((await params).username);
  const c = BACKEND ? await getPublicProfileServer(username).catch(() => null) : getCreatorByUsername(username);
  if (!c) return ogImage({ eyebrow: "Profile", title: "Creators on Commonplace" });
  const [avatar, cover] = await Promise.all([embedImage(c.avatar, 256), embedImage(c.cover)]);
  return ogImage({
    eyebrow: c.verified ? "Verified creator" : "Creator",
    title: c.name,
    subtitle: [c.headline, c.location].filter(Boolean).join(" · "),
    image: cover,
    avatar,
    byline: c.username ? `@${c.username}` : undefined,
  });
}
