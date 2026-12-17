import { Suspense } from "react";
import { notFound } from "next/navigation";
import { raisesService } from "@/services/raises.service";
import { RaiseManager } from "@/features/raises/components/raise-manager";

export const metadata = { title: "Manage Raise" };

export default async function ManageRaisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const raise = await raisesService.getById(id);
  // NOTE: ownership is NOT enforced here (demo). In production, verify the
  // signed-in user owns this Raise on the server and rely on RLS.
  if (!raise) notFound();
  return (
    <Suspense>
      <RaiseManager raise={raise} />
    </Suspense>
  );
}
