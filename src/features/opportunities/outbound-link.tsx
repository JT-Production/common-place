"use client";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useOpportunityFeed } from "@/stores/opportunity-feed-store";
import { cn } from "@/lib/utils";

/**
 * Opens the ORIGINAL listing/application page in a new tab and records an outbound click (Brief §8).
 * `rel="nofollow"` + no referrer: we link out, we don't endorse. Demo sources use the reserved `.example`
 * domain, so in the demo we show where the link would go instead of opening a dead page.
 */
export function OutboundLink({
  url,
  listingId,
  label,
  variant = "default",
  size = "lg",
  className,
}: {
  url: string;
  listingId: string;
  label?: string;
  variant?: "default" | "outline" | "lime" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const track = useOpportunityFeed((s) => s.track);
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  })();
  return (
    <Button asChild variant={variant} size={size} className={cn(className)}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        referrerPolicy="no-referrer"
        onClick={(e) => {
          track("outbound", listingId, true);
          if (host.endsWith(".example")) {
            e.preventDefault();
            toast("Demo listing", { description: `In the live app this opens the original page: ${url}` });
          }
        }}
      >
        {label ?? `Apply on ${host}`} <ExternalLink />
      </a>
    </Button>
  );
}
