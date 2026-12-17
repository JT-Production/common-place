import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProfileView } from "@/features/profile/profile-view";
import { creators } from "@/mocks/creators";
import { getCreatorByUsername } from "@/lib/people";

export function generateStaticParams() {
  return creators.map((c) => ({ username: c.username }));
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const c = getCreatorByUsername((await params).username);
  return c
    ? { title: `${c.name} (@${c.username})`, description: c.bio, openGraph: { images: [c.cover] } }
    : { title: "Profile not found" };
}

export default async function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const creator = getCreatorByUsername(username);
  if (!creator) notFound();
  return <ProfileView creator={creator} />;
}
