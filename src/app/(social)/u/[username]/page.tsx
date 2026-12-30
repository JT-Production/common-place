import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProfileView } from "@/features/profile/profile-view";
import { creators } from "@/mocks/creators";
import { getCreatorByUsername } from "@/lib/people";
import { BACKEND } from "@/config/backend";
import { LiveProfile } from "@/features/profile/live-profile";
import { getPublicProfileServer } from "@/lib/backend/orgs-server";

// Real mode: metadata (name, headline for link previews) refreshes every 5 minutes; the page itself is live.
export const revalidate = 300;

export function generateStaticParams() {
  // Real accounts are loaded on demand; the demo pre-renders its seeded people.
  return BACKEND ? [] : creators.map((c) => ({ username: c.username }));
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const username = (await params).username;
  if (BACKEND) {
    const name = decodeURIComponent(username);
    const p = await getPublicProfileServer(name).catch(() => null);
    if (!p) return { title: `@${name}`, robots: { index: false } };
    const title = `${p.name} (@${p.username})`;
    const description = p.headline || p.bio?.slice(0, 160) || `${p.name} on Commonplace`;
    return {
      title,
      description,
      alternates: { canonical: `/u/${p.username}` },
      openGraph: { title, description, type: "profile", url: `/u/${p.username}` },
      twitter: { card: "summary_large_image", title, description },
    };
  }
  const c = getCreatorByUsername(username);
  return c ? { title: `${c.name} (@${c.username})`, description: c.bio } : { title: "Profile not found" };
}

export default async function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (BACKEND) return <LiveProfile username={decodeURIComponent(username)} />;
  const creator = getCreatorByUsername(username);
  if (!creator) notFound();
  return <ProfileView creator={creator} />;
}
