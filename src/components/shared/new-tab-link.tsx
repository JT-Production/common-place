"use client";
import { forwardRef } from "react";
import { toast } from "sonner";
import { isFramed } from "@/lib/supabase/client";

/**
 * A link that opens in a new tab — and still works when the app runs inside a frame that blocks new tabs
 * (e.g. an embedded preview). If the browser refuses the new tab, internal pages open in the same tab and
 * external links are copied to the clipboard instead of the click silently doing nothing.
 */
export const NewTabLink = forwardRef<
  HTMLAnchorElement,
  React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
>(function NewTabLink({ href, onClick, rel, children, ...props }, ref) {
  const external = /^https?:\/\//i.test(href);
  return (
    <a
      ref={ref}
      href={href}
      target="_blank"
      rel={rel ?? (external ? "noopener noreferrer nofollow" : "noopener")}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !isFramed() || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        const w = window.open(href, "_blank");
        if (w) {
          w.opener = null;
          return;
        }
        if (!external) {
          window.location.assign(href);
          return;
        }
        void navigator.clipboard?.writeText(href).catch(() => {});
        toast("This preview can't open new tabs", {
          description: `Link copied — paste it in a new tab: ${href}`,
        });
      }}
      {...props}
    >
      {children}
    </a>
  );
});
