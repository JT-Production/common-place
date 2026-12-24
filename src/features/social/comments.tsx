"use client";
import { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { AuthorAvatar } from "./author-avatar";
import { useRequireAuth } from "./use-require-auth";
import { useComments } from "./use-posts";
import { Trash2 } from "lucide-react";
import { BACKEND } from "@/config/backend";
import { useSocial } from "@/stores/social-store";
import { useSession } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { resolveAuthor } from "@/lib/people";
import { relative, TODAY } from "@/lib/formatters";
import { withNext } from "@/lib/redirect";
import { cn } from "@/lib/utils";

export function Comments({ postId }: { postId: string }) {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const likedComments = useSocial((s) => s.likedComments);
  const toggleLike = useSocial((s) => s.toggleCommentLike);
  const { list, add, remove } = useComments(postId);
  const guard = useRequireAuth();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  // Real accounts can't comment on demo posts (and demo personas can't comment on real ones).
  const canWrite = !BACKEND || user?.authSource === "supabase";

  return (
    <section id="comments" aria-labelledby="comments-h" className="rounded-3xl border bg-card p-4 sm:p-5">
      <h2 id="comments-h" className="font-sans text-base font-semibold tracking-normal">
        Comments <span className="text-muted-foreground tabular">{list.length}</span>
      </h2>
      {hydrated && user && canWrite ? (
        <form
          className="mt-4 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!body.trim() || sending) return;
            setSending(true);
            const ok = await add({
              id: `lc-${Date.now().toString(36)}`,
              postId,
              authorId: BACKEND ? user.id : (user.creatorId ?? user.id),
              body: body.trim(),
              date: BACKEND ? new Date().toISOString() : TODAY.toISOString(),
              likes: 0,
            });
            setSending(false);
            if (ok) setBody("");
          }}
        >
          <label htmlFor="new-comment" className="sr-only">
            Add a comment
          </label>
          <Textarea
            id="new-comment"
            value={body}
            maxLength={400}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a thoughtful comment…"
            className="min-h-11 flex-1 resize-none"
          />
          <Button type="submit" disabled={!body.trim() || sending}>
            Reply
          </Button>
        </form>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          <Link href={withNext("/sign-in", `/posts/${postId}`)} className="font-medium text-foreground underline">
            Sign in
          </Link>{" "}
          to join the conversation.
        </p>
      )}
      <ul className="mt-4 divide-y">
        {list.map((c) => {
          const a = resolveAuthor({ type: "person", id: c.authorId, profile: c.author }, user);
          const mine = BACKEND && user?.authSource === "supabase" && c.authorId === user.id;
          if (!a) return null;
          const liked = hydrated && likedComments.includes(c.id);
          return (
            <li key={c.id} className="flex gap-3 py-4">
              <Link href={a.href} tabIndex={-1} aria-hidden>
                <AuthorAvatar author={a} className="size-9" />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <Link href={a.href} className="font-medium hover:underline">
                    {a.name}
                  </Link>{" "}
                  <span className="text-xs text-muted-foreground">· {relative(c.date)}</span>
                </p>
                <p className="mt-0.5 text-sm leading-relaxed">{c.body}</p>
              </div>
              {mine && (
                <button
                  type="button"
                  aria-label="Delete comment"
                  onClick={() => void remove(c.id)}
                  className="inline-flex size-8 cursor-pointer items-center justify-center self-start rounded-full text-muted-foreground hover:bg-secondary"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label={liked ? "Unlike comment" : "Like comment"}
                aria-pressed={liked}
                onClick={() => guard("Sign in to like comments", () => toggleLike(c.id))}
                className="inline-flex h-8 cursor-pointer items-center gap-1 self-start rounded-full px-2 text-xs text-muted-foreground hover:bg-secondary"
              >
                <Heart className={cn("size-3.5", liked && "fill-[#ef4444] text-[#ef4444]")} />
                <span className="tabular">{c.likes + (liked ? 1 : 0)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
