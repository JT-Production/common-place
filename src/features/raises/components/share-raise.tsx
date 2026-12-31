"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BarChart3, Check, Copy, Mail, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { NewTabLink } from "@/components/shared/new-tab-link";
import { BRAND_PATHS } from "@/components/shared/brand-paths";
import { cn } from "@/lib/utils";
import { getSupabase } from "@/lib/supabase/client";
import { BACKEND } from "@/config/backend";
import { useSession } from "@/stores/session-store";
import {
  channelUrl,
  detectVisitSource,
  publicOrigin,
  raiseUrl,
  recordRaiseVisit,
  shareText,
  type ShareChannel,
} from "@/lib/backend/raise-share";

export type ShareableRaise = { slug: string; title: string; creatorName: string; excerpt?: string };

const noopSubscribe = () => () => {};
/** navigator.share exists (most phones, Safari, Edge). Hydration-safe: false on the server. */
function useCanNativeShare() {
  return useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false,
  );
}
/**
 * Absolute links need window (or NEXT_PUBLIC_SITE_URL). Read the origin through useSyncExternalStore so the server
 * render and hydration agree, then the real origin applies — React doesn't repair mismatched href attributes.
 */
// What the server rendered (React also uses this during hydration in the browser, then switches to publicOrigin).
const serverOrigin = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
function useOrigin() {
  return useSyncExternalStore(noopSubscribe, publicOrigin, serverOrigin);
}

async function copyText(text: string, fallbackInput?: HTMLInputElement | null) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API blocked (embedded previews, older browsers): select the field and use the legacy command.
    if (!fallbackInput) return false;
    fallbackInput.focus();
    fallbackInput.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}

function BrandIcon({ channel }: { channel: ShareChannel }) {
  if (channel === "email") return <Mail className="size-[18px]" aria-hidden />;
  if (channel === "linkedin")
    return (
      <span aria-hidden className="text-[13px] leading-none font-bold tracking-tight">
        in
      </span>
    );
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
      <path d={BRAND_PATHS[channel]} />
    </svg>
  );
}

const CHANNELS: { id: ShareChannel; label: string }[] = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "x", label: "X" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "telegram", label: "Telegram" },
  { id: "email", label: "Email" },
];

/** Copy link + native share sheet + pre-filled channels. Used in the dialog and inline after publishing. */
export function ShareRaisePanel({ raise, className }: { raise: ShareableRaise; className?: string }) {
  const origin = useOrigin();
  const url = raiseUrl(raise.slug, undefined, origin);
  const canShare = useCanNativeShare();
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const done = await copyText(url, input.current);
    if (done) {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
      toast.success("Link copied", { description: "Paste it anywhere — WhatsApp, Instagram bio, email…" });
    } else {
      input.current?.select();
      toast("Couldn't copy automatically", { description: "The link is selected — copy it with Ctrl/⌘ + C." });
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title: raise.title, text: shareText(raise.title, raise.creatorName), url });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") void copy(); // unsupported target → fall back to copying
    }
  };

  return (
    <div className={cn("@container min-w-0 space-y-4", className)}>
      <div>
        <label htmlFor={`share-url-${raise.slug}`} className="text-xs font-medium text-muted-foreground">
          Public link
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id={`share-url-${raise.slug}`}
            ref={input}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 w-0 min-w-0 flex-1 rounded-xl border bg-secondary/60 px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="button" onClick={copy} variant={copied ? "outline" : "default"} className="h-11 shrink-0">
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
          </Button>
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {copied ? "Link copied to clipboard" : ""}
        </p>
      </div>

      {canShare && (
        <Button type="button" variant="lime" className="h-11 w-full" onClick={nativeShare}>
          <Share2 /> Share via…
        </Button>
      )}

      <div>
        <p className="text-xs font-medium text-muted-foreground">Share to</p>
        <ul className="mt-2 grid grid-cols-3 gap-2 @lg:grid-cols-6">
          {CHANNELS.map((c) => {
            const href = channelUrl(c.id, raise.slug, raise.title, raise.creatorName, origin);
            const cls =
              "flex flex-col items-center gap-1.5 rounded-2xl border bg-card px-2 py-3 text-[11px] font-medium hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
            const body = (
              <>
                <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-foreground">
                  <BrandIcon channel={c.id} />
                </span>
                {c.label}
              </>
            );
            return (
              <li key={c.id}>
                {c.id === "email" ? (
                  <a href={href} className={cls} aria-label={`Share by email`}>
                    {body}
                  </a>
                ) : (
                  <NewTabLink href={href} className={cls} aria-label={`Share on ${c.label}`}>
                    {body}
                  </NewTabLink>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Instagram and TikTok don&apos;t accept links in posts — copy the link into your bio, story link sticker or a
          DM.
        </p>
      </div>
    </div>
  );
}

export function ShareRaiseDialog({
  raise,
  trigger,
  open,
  onOpenChange,
  title = "Share this Raise",
  description,
}: {
  raise: ShareableRaise;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: string;
  description?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger !== null && trigger !== undefined && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={title}
        description={
          description ??
          "Anyone with the link can open this Raise — no account needed. It shows a preview card when pasted."
        }
      >
        <ShareRaisePanel raise={raise} />
      </DialogContent>
    </Dialog>
  );
}

/** Icon button (Raise page) or full button (creator pages) that opens the share dialog. */
export function ShareRaiseButton({
  raise,
  variant = "icon",
  className,
  label = "Share Raise",
}: {
  raise: ShareableRaise;
  variant?: "icon" | "full";
  className?: string;
  label?: string;
}) {
  return (
    <ShareRaiseDialog
      raise={raise}
      trigger={
        variant === "icon" ? (
          <Button variant="outline" size="icon" className={cn("rounded-full", className)} aria-label={label}>
            <Share2 />
          </Button>
        ) : (
          <Button variant="lime" className={className}>
            <Share2 /> {label}
          </Button>
        )
      }
    />
  );
}

/** Counts one visit per visitor per day (server-side dedupe). Renders nothing. */
export function RaiseVisitTracker({ raiseId, creatorId }: { raiseId: string; creatorId: string }) {
  const me = useSession((s) => s.user);
  const sent = useRef(false);
  useEffect(() => {
    if (!BACKEND || sent.current) return;
    if (me?.id === creatorId) return; // the server ignores it too
    const sb = getSupabase();
    if (!sb) return;
    sent.current = true;
    void recordRaiseVisit(sb, raiseId, detectVisitSource());
    // Tidy the address bar so a re-shared link doesn't carry the old channel tag.
    const u = new URL(window.location.href);
    if (u.searchParams.has("s")) {
      u.searchParams.delete("s");
      window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    }
  }, [raiseId, creatorId, me?.id]);
  return null;
}

/** Shown to the creator on their own live Raise page: a clear way to share and see how the link is doing. */
export function OwnerShareCallout({
  raise,
  raiseId,
  creatorId,
}: {
  raise: ShareableRaise;
  raiseId: string;
  creatorId: string;
}) {
  const me = useSession((s) => s.user);
  if (!me || me.id !== creatorId) return null;
  return (
    <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-lime-soft p-4 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-medium">This is your Raise.</span> Share the link to bring supporters here from WhatsApp,
        X, Instagram, email and more.
      </p>
      <div className="flex shrink-0 gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={`/my-raises/${raiseId}`}>
            <BarChart3 /> Link visits
          </Link>
        </Button>
        <ShareRaiseDialog
          raise={raise}
          trigger={
            <Button size="sm">
              <Share2 /> Share Raise
            </Button>
          }
        />
      </div>
    </div>
  );
}
