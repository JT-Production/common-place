import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { StatusPill } from "@/components/shared/status-badge";
import { TicketReply } from "@/features/support/ticket-reply";
import { tickets } from "@/mocks/admin";
import { formatDate } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { TicketThread } from "@/features/admin/admin-live";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (BACKEND) return <TicketThread id={id} />;
  const t = tickets.find((x) => x.id === id);
  if (!t) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/support"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Support
      </Link>
      <PageHeader
        title={t.subject}
        description={`${t.id} · ${t.category} · opened ${formatDate(t.date)}`}
        actions={<StatusPill value={t.status} />}
      />
      <TicketReply initial={t.messages} />
    </div>
  );
}
