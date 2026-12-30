"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ErrorState } from "@/components/shared/states";
import { StatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { getSupabase } from "@/lib/supabase/client";
import {
  contactRef,
  contactTopicLabel,
  fetchContactMessages,
  setContactStatus,
  type ContactMessage,
} from "@/lib/backend/verification";
import { formatDate, relative } from "@/lib/formatters";

const sb = () => getSupabase()!;

export function useContactMessages() {
  return useQuery({ queryKey: ["admin", "contact"], queryFn: () => fetchContactMessages(sb()) });
}

/** Messages from the public contact form. Replies go out by email from the admin's own mail client. */
export function LiveContactMessages() {
  const q = useContactMessages();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = q.data?.find((m) => m.id === openId) ?? null;

  const setStatus = async (m: ContactMessage, status: ContactMessage["status"]) => {
    try {
      await setContactStatus(sb(), m.id, status);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin", "contact"] }),
        qc.invalidateQueries({ queryKey: ["raises", "admin-queue"] }),
      ]);
      toast.success(status === "resolved" ? `${contactRef(m)} marked as handled` : `${contactRef(m)} reopened`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (q.isLoading) return <Skeleton className="h-64 w-full rounded-3xl" />;
  if (q.error) return <ErrorState description={(q.error as Error).message} onRetry={() => void q.refetch()} />;

  return (
    <>
      <DataTable
        rows={q.data ?? []}
        empty="No contact form messages yet."
        searchKeys={(m) => `${contactRef(m)} ${m.name} ${m.email} ${m.body}`}
        filters={{
          label: "Status",
          options: [
            { label: "New", value: "new" },
            { label: "Handled", value: "resolved" },
          ],
          get: (m) => m.status,
        }}
        mobileTitle={(m) => (
          <button type="button" className="text-left font-medium" onClick={() => setOpenId(m.id)}>
            {m.name}
          </button>
        )}
        columns={[
          { key: "ref", header: "ID", cell: (m) => <span className="font-mono text-xs">{contactRef(m)}</span> },
          {
            key: "from",
            header: "From",
            hideOnMobile: true,
            cell: (m) => (
              <button type="button" className="block min-w-0 text-left hover:underline" onClick={() => setOpenId(m.id)}>
                <span className="block truncate font-medium">{m.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{m.email}</span>
              </button>
            ),
          },
          { key: "topic", header: "Topic", cell: (m) => contactTopicLabel(m.topic) },
          {
            key: "msg",
            header: "Message",
            cell: (m) => (
              <button
                type="button"
                className="block max-w-[320px] truncate text-left text-muted-foreground hover:text-foreground"
                onClick={() => setOpenId(m.id)}
              >
                {m.body}
              </button>
            ),
          },
          {
            key: "when",
            header: "Received",
            cell: (m) => <span className="text-muted-foreground">{relative(m.created_at)}</span>,
            sortValue: (m) => m.created_at,
          },
          {
            key: "status",
            header: "Status",
            cell: (m) => <StatusPill value={m.status === "new" ? "open" : "resolved"} />,
          },
        ]}
      />
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent
          className="sm:max-w-lg"
          title={open ? `${contactRef(open)} · ${contactTopicLabel(open.topic)}` : "Message"}
          description={open ? `${open.name} · ${formatDate(open.created_at, "d MMM yyyy, HH:mm")}` : undefined}
        >
          {open && (
            <div className="space-y-4">
              <p className="rounded-2xl bg-secondary p-4 text-sm whitespace-pre-line">{open.body}</p>
              <p className="text-xs text-muted-foreground">
                {open.user_id ? "Sent while signed in." : "Sent by a visitor (not signed in)."} Reply from your email —
                the sender only gets what you send them.
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: your message to Commonplace (${contactRef(open)})`)}`}
                  >
                    <Mail /> Reply by email
                  </a>
                </Button>
                {open.status === "new" ? (
                  <Button size="sm" onClick={() => setStatus(open, "resolved")}>
                    <CheckCircle2 /> Mark handled
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setStatus(open, "new")}>
                    <RotateCcw /> Reopen
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
