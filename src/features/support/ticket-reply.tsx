"use client";
import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { formatDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { SupportTicket } from "@/types";

export function TicketReply({ initial }: { initial: SupportTicket["messages"] }) {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {messages.map((m, i) => (
          <li
            key={i}
            className={cn(
              "max-w-[85%] rounded-3xl p-4 text-sm",
              m.from === "user"
                ? "ml-auto rounded-br-lg bg-primary text-primary-foreground"
                : "rounded-bl-lg border bg-card",
            )}
          >
            <p className={cn("mb-1 text-xs", m.from === "user" ? "opacity-70" : "text-muted-foreground")}>
              {m.from === "user" ? "You" : "Commonplace Support"} · {formatDate(m.date, "d MMM, HH:mm")}
            </p>
            {m.body}
          </li>
        ))}
      </ol>
      <form
        className="flex items-end gap-2 rounded-3xl border bg-card p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setMessages((m) => [...m, { from: "user", body: text.trim(), date: new Date().toISOString() }]);
          setText("");
        }}
      >
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a reply…"
          className="min-h-12 border-0 focus:ring-0"
          aria-label="Reply"
        />
        <Button type="submit" size="icon" disabled={!text.trim()} aria-label="Send">
          <Send />
        </Button>
      </form>
    </div>
  );
}
