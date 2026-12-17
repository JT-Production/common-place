import { PageHeader } from "@/components/shared/headers";
import { TicketForm } from "@/features/support/ticket-form";
export const metadata = { title: "New ticket" };
export default function NewTicketPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="New support ticket" description="We usually reply within one business day (demo estimate)." />
      <TicketForm />
    </div>
  );
}
