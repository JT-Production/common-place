import { notFound, redirect } from "next/navigation";
import { raisesService } from "@/services/raises.service";
import { EditRaiseForm } from "@/features/raises/components/edit-raise-form";
import { BACKEND } from "@/config/backend";
import { getOwnRaiseServer } from "@/lib/backend/raises-server";
export const metadata = { title: "Edit Raise" };
export default async function EditRaisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const raise = BACKEND ? await getOwnRaiseServer(id) : await raisesService.getById(id);
  if (!raise) notFound();
  // Drafts and Raises sent back for changes are edited in the full wizard.
  if (BACKEND && (raise.status === "draft" || raise.status === "rejected")) redirect(`/create-raise?edit=${raise.id}`);
  return <EditRaiseForm raise={raise} />;
}
