import Link from "next/link";
import { Plus, Scale, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/shared/status-badge";
import { tickets, disputes } from "@/mocks/admin";
import { getRaiseById } from "@/mocks/raises";
import { formatDate, formatMoney } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { LiveSupportPage } from "@/features/support/live-support";

export const metadata = { title: "Support" };

export default function SupportPage() {
  if (BACKEND) return <LiveSupportPage />;
  const mine = tickets.filter((t) => t.requester === "Tobi Adeyemi");
  const myDisputes = disputes.filter((d) => d.opener === "Tobi Adeyemi");
  return (
    <div className="space-y-8">
      <PageHeader
        title="Support"
        description="Your tickets and payment disputes."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/support/disputes/new">
                <Scale /> Open a dispute
              </Link>
            </Button>
            <Button asChild>
              <Link href="/support/new">
                <Plus /> New ticket
              </Link>
            </Button>
          </>
        }
      />
      <section>
        <h2 className="mb-3 text-sm font-semibold">Tickets</h2>
        <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
          {mine.map((t) => (
            <li key={t.id}>
              <Link href={`/support/${t.id}`} className="flex items-center gap-4 p-4 hover:bg-secondary/60 sm:p-5">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary">
                  <MessageSquare className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{t.subject}</span>
                  <span className="text-xs text-muted-foreground">
                    {t.id} · {t.category} · {formatDate(t.date)}
                  </span>
                </span>
                <StatusPill value={t.status} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold">Disputes</h2>
        <ul className="space-y-2">
          {myDisputes.map((d) => (
            <li key={d.id} className="rounded-3xl border bg-card p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">{d.reason}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {d.id} · {getRaiseById(d.raiseId)?.title} · {formatMoney(d.amount)}
                  </p>
                </div>
                <StatusPill value={d.status} />
              </div>
              <ol className="mt-4 flex gap-2 text-[11px]">
                {["submitted", "under_review", "resolved"].map((s, i) => {
                  const reached = ["submitted", "under_review", "resolved"].indexOf(d.status) >= i;
                  return (
                    <li key={s} className="flex-1">
                      <span className={`block h-1 rounded-full ${reached ? "bg-foreground" : "bg-secondary"}`} />
                      <span className="mt-1.5 block text-muted-foreground capitalize">{s.replace("_", " ")}</span>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
