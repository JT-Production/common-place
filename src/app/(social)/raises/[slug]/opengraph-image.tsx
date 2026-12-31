import { BACKEND } from "@/config/backend";
import { getPublicSupabase } from "@/lib/backend/raises-server";
import { fetchRaiseBySlug, PUBLIC_STATUSES } from "@/lib/backend/raises";
import { raisesService } from "@/services/raises.service";
import { embedImage, ogImage, OG_SIZE, OG_TYPE } from "@/lib/og";
import { formatMoney } from "@/lib/formatters";

export const alt = "A Raise on Commonplace";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Anonymous read: only public Raises get a real card (drafts and Raises in review stay private).
  const r = BACKEND
    ? await fetchRaiseBySlug(getPublicSupabase(), slug).catch(() => null)
    : await raisesService.getBySlug(slug);
  if (!r || !PUBLIC_STATUSES.includes(r.status))
    return ogImage({ eyebrow: "Raise", title: "Fund what people are building", subtitle: "Commonplace" });
  const [image, avatar] = await Promise.all([embedImage(r.image), embedImage(r.creator.avatar, 256)]);
  return ogImage({
    eyebrow: r.status === "completed" ? "Funded Raise" : "Raise",
    title: r.title,
    subtitle: r.excerpt,
    image,
    avatar,
    byline: r.creator.name,
    progress: r.goal > 0 ? r.raised / r.goal : 0,
    progressLabel: `${formatMoney(r.raised, r.currency, { compact: true })} of ${formatMoney(r.goal, r.currency, { compact: true })}`,
  });
}
