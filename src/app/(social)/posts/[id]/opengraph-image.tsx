import { BACKEND, isUuid } from "@/config/backend";
import { getPublicPostServer } from "@/lib/backend/orgs-server";
import { getPost } from "@/mocks/posts";
import { resolveAuthor } from "@/lib/people";
import { embedImage, ogImage, OG_SIZE, OG_TYPE } from "@/lib/og";

export const alt = "A post on Commonplace";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

async function load(id: string) {
  if (BACKEND) {
    if (!isUuid(id)) return null;
    const p = await getPublicPostServer(id).catch(() => null);
    return p ? { body: p.body, image: p.media?.[0], name: p.author?.name, avatar: p.author?.avatar_url } : null;
  }
  const p = getPost(id);
  const a = p ? resolveAuthor(p.author) : null;
  return p ? { body: p.body, image: p.media?.[0], name: a?.name, avatar: a?.avatar } : null;
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const p = await load((await params).id);
  if (!p) return ogImage({ eyebrow: "Post", title: "What people are building on Commonplace" });
  const [image, avatar] = await Promise.all([embedImage(p.image), embedImage(p.avatar, 256)]);
  return ogImage({ eyebrow: "Post", title: p.body, image, avatar, byline: p.name ?? undefined });
}
