"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ProfileView } from "@/features/profile/profile-view";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { profileForUser } from "@/lib/people";
import { Skeleton } from "@/components/ui/skeleton";

/** Your own public profile, as others see it — with an edit entry point. */
export default function MyProfilePage() {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const router = useRouter();
  const isOrg = user?.accountType === "institution";
  const isAdmin = user?.role === "admin";
  useEffect(() => {
    if (isOrg) router.replace("/workspace/profile");
    else if (isAdmin) router.replace("/admin/settings");
  }, [isOrg, isAdmin, router]);
  if (!hydrated || !user || isOrg || isAdmin) return <Skeleton className="h-72 w-full rounded-[28px]" />;
  return <ProfileView creator={profileForUser(user)} isOwner />;
}
