import { Suspense } from "react";
import { notFound } from "next/navigation";
import { raisesService } from "@/services/raises.service";
import { RaiseManager } from "@/features/raises/components/raise-manager";
import { BACKEND } from "@/config/backend";
import { getOwnRaiseServer } from "@/lib/backend/raises-server";

export const metadata = { title: "Manage Raise" };

export default async function ManageRaisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Real-DB mode: only the creator can open their manage page (RLS + an ownership check).
  const raise = BACKEND ? await getOwnRaiseServer(id) : await raisesService.getById(id);
  if (!raise) notFound();
  return (
    <Suspense>
      <RaiseManager raise={raise} />
    </Suspense>
  );
}
