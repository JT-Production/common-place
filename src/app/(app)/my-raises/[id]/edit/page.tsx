import { notFound } from "next/navigation";
import { raisesService } from "@/services/raises.service";
import { EditRaiseForm } from "@/features/raises/components/edit-raise-form";
export const metadata = { title: "Edit Raise" };
export default async function EditRaisePage({ params }: { params: Promise<{ id: string }> }) {
  const raise = await raisesService.getById((await params).id);
  if (!raise) notFound();
  return <EditRaiseForm raise={raise} />;
}
