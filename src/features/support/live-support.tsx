"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSupabase } from "@/lib/supabase/client";
import { adminErrorMessage, fetchMyTickets, ticketCategoryLabel, ticketRef } from "@/lib/backend/admin";
import { useSession } from "@/stores/session-store";
import { formatDate, relative } from "@/lib/formatters";

/** The member's support tickets (real data). Disputes arrive with payments (Phase 4). */
export function LiveSupportPage() {
  const uid = useSession((s) => s.user?.id);
  const q = useQuery({
    queryKey: ["tickets", "mine", uid],
    queryFn: () => fetchMyTickets(getSupabase()!, uid!),
    enabled: !!uid,
  });
  return (
    <div className="space-y-8">
      <PageHeader
        title="Support"
        description="Ask us anything about your account, Raises or opportunities. We reply here and notify you."
        actions={
          <Button asChild>
            <Link href="/support/new">
              <Plus /> New ticket
            </Link>
          </Button>
        }
      />
      <section>
        <h2 className="mb-3 text-sm font-semibold">Your tickets</h2>
        {q.isPending ? (
          <Skeleton className="h-40 w-full rounded-3xl" />
        ) : q.isError ? (
          <ErrorState description={adminErrorMessage(q.error)} onRetry={() => q.refetch()} />
        ) : q.data.length === 0 ? (
          <EmptyState
            title="No tickets yet"
            description="If something isn't working, open a ticket and we'll get back to you."
          />
        ) : (
          <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
            {q.data.map((t) => (
              <li key={t.id}>
                <Link href={`/support/${t.id}`} className="flex items-center gap-4 p-4 hover:bg-secondary/60 sm:p-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary">
                    <MessageSquare className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{t.subject}</span>
                    <span className="text-xs text-muted-foreground">
                      {ticketRef(t)} · {ticketCategoryLabel(t.category)} · opened {formatDate(t.created_at)} · last
                      reply {relative(t.last_message_at)}
                    </span>
                  </span>
                  <StatusPill value={t.status === "awaiting_reply" ? "replied" : t.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-muted-foreground">Payment disputes open here once contributions go live.</p>
    </div>
  );
}
