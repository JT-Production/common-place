"use client";
import { useState } from "react";
import Link from "next/link";
import { ImagePlus, Link2, Rocket, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { SmartImage } from "@/components/shared/smart-image";
import { AuthorAvatar } from "./author-avatar";
import { useSession } from "@/stores/session-store";
import { useSocial } from "@/stores/social-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { categories } from "@/mocks/categories";
import { raises } from "@/mocks/raises";
import { getInstitution } from "@/mocks/institutions";
import { unsplash } from "@/mocks/media";
import { profileForUser } from "@/lib/people";
import { TODAY } from "@/lib/formatters";
import { withNext } from "@/lib/redirect";
import type { Post } from "@/types";
import { cn } from "@/lib/utils";

const MAX = 600;
/** Demo uploads: picks from a small library because real storage isn't connected. */
const demoImages = ["1513364776144-60967b0f800f", "1522202176988-66273c2fd55f", "1511512578047-dfb367046420"];

/** Post composer (PD §3): text, image, link and an optional linked Raise. Saved locally (simulated). */
export function Composer({ className, onPosted }: { className?: string; onPosted?: () => void }) {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const addPost = useSocial((s) => s.addPost);
  const [body, setBody] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [raiseId, setRaiseId] = useState("");
  const [category, setCategory] = useState("");

  if (!hydrated) return <div className={cn("h-32 rounded-3xl border bg-card", className)} />;
  if (!user)
    return (
      <div className={cn("flex flex-col gap-3 rounded-3xl border bg-card p-5 sm:flex-row sm:items-center", className)}>
        <p className="flex-1 text-sm text-muted-foreground">
          Share work in progress, milestones and updates with people who follow you.
        </p>
        <Button asChild variant="lime" pill>
          <Link href={withNext("/sign-up", "/feed")}>Join to post</Link>
        </Button>
      </div>
    );

  const org = user.accountType === "institution" ? getInstitution(user.orgId ?? "") : undefined;
  const me = profileForUser(user);
  const authorView = org
    ? { type: "org" as const, name: org.name, avatar: org.logo }
    : { type: "person" as const, name: me.name, avatar: me.avatar };
  const myRaises = raises.filter((r) => r.creatorId === user.creatorId && r.status === "active");
  const cat = category || (org ? "" : me.categories[0]) || categories[0]!.slug;

  const submit = () => {
    const text = body.trim();
    if (!text) return;
    let url: URL | null = null;
    if (link.trim()) {
      try {
        url = new URL(link.trim().startsWith("http") ? link.trim() : `https://${link.trim()}`);
      } catch {
        toast.error("That link doesn't look right");
        return;
      }
    }
    const post: Post = {
      id: `local-${Date.now().toString(36)}`,
      author: org ? { type: "org", id: org.id } : { type: "person", id: user.creatorId ?? user.id },
      kind: raiseId ? "raise" : image ? "image" : url ? "link" : "text",
      body: text,
      media: image ? [unsplash(image)] : undefined,
      link: url ? { url: url.toString(), title: url.hostname + url.pathname, domain: url.hostname } : undefined,
      raiseId: raiseId || undefined,
      categorySlug: cat,
      tags: Array.from(text.matchAll(/#([\p{L}\p{N}_]+)/gu)).map((m) => m[1]!.toLowerCase()),
      date: TODAY.toISOString(),
      likes: 0,
      comments: 0,
      reposts: 0,
    };
    addPost(post);
    setBody("");
    setImage(null);
    setLink("");
    setShowLink(false);
    setRaiseId("");
    toast.success("Posted", { description: "Saved in this browser only (simulated)." });
    onPosted?.();
  };

  return (
    <div className={cn("rounded-3xl border bg-card p-4 sm:p-5", className)}>
      <div className="flex gap-3">
        <AuthorAvatar author={authorView} className="size-11" />
        <div className="min-w-0 flex-1">
          <label htmlFor="composer" className="sr-only">
            Write a post
          </label>
          <Textarea
            id="composer"
            value={body}
            maxLength={MAX}
            onChange={(e) => setBody(e.target.value)}
            placeholder={org ? `Share news from ${org.name}…` : "Share what you're working on…"}
            className="min-h-20 resize-none border-0 bg-transparent p-0 text-[15px] shadow-none focus-visible:ring-0"
          />
          {image && (
            <div className="relative mt-2 aspect-[16/10] overflow-hidden rounded-2xl">
              <SmartImage src={unsplash(image)} alt="Selected image" fill sizes="500px" />
              <button
                type="button"
                onClick={() => setImage(null)}
                aria-label="Remove image"
                className="absolute top-2 right-2 inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
          {showLink && (
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Paste a link (https://…)"
              aria-label="Link"
              className="mt-2 h-10 w-full rounded-xl border bg-background px-3 text-sm"
            />
          )}
          {raiseId && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs">
              <Rocket className="size-3.5" /> Linked: {raises.find((r) => r.id === raiseId)?.title}
              <button type="button" onClick={() => setRaiseId("")} aria-label="Unlink Raise" className="cursor-pointer">
                <X className="size-3.5" />
              </button>
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Add an image (demo library)"
          onClick={() => setImage(demoImages[(demoImages.indexOf(image ?? "") + 1) % demoImages.length]!)}
        >
          <ImagePlus />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Add a link"
          aria-pressed={showLink}
          onClick={() => setShowLink(!showLink)}
        >
          <Link2 />
        </Button>
        {myRaises.length > 0 && (
          <select
            value={raiseId}
            onChange={(e) => setRaiseId(e.target.value)}
            aria-label="Link one of your Raises"
            className="h-8 max-w-40 rounded-lg border bg-background px-2 text-xs"
          >
            <option value="">Link a Raise…</option>
            {myRaises.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        )}
        <select
          value={cat}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Topic"
          className="h-8 max-w-40 rounded-lg border bg-background px-2 text-xs"
        >
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <span className="ml-auto text-xs text-muted-foreground tabular">
          {body.length}/{MAX}
        </span>
        <Button size="sm" pill disabled={!body.trim()} onClick={submit}>
          Post
        </Button>
      </div>
    </div>
  );
}
