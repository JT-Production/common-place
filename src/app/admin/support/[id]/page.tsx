import { notFound } from "next/navigation";
import { TicketThread } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Ticket" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!BACKEND) notFound();
  return <TicketThread id={id} staffView />;
}
