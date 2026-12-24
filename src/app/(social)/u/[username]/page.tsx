import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProfileView } from "@/features/profile/profile-view";
import { creators } from "@/mocks/creators";
import { getCreatorByUsername } from "@/lib/people";
import { BACKEND } from "@/config/backend";
import { LiveProfile } from "@/features/profile/live-profile";

export function generateStaticParams() {
  // Real accounts are loaded on demand; the demo pre-renders its seeded people.
  return BACKEND ? [] : creators.map((c) => ({ username: c.username }));
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const username = (await params).username;
  if (BACKEND) return { title: `@${username}` };
  const c = getCreatorByUsername(username);
  return c
    ? { title: `${c.name} (@${c.username})`, description: c.bio, openGraph: { images: [c.cover] } }
    : { title: "Profile not found" };
}

export default async function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (BACKEND) return <LiveProfile username={decodeURIComponent(username)} />;
  const creator = getCreatorByUsername(username);
  if (!creator) notFound();
  return <ProfileView creator={creator} />;
}
