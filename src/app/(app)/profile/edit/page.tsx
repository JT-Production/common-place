"use client";
import { ProfileEdit } from "@/features/profile/profile-edit";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";

export default function EditProfilePage() {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  if (!hydrated || !user) return null;
  return <ProfileEdit key={user.id} />;
}
