import { BadgeCheck, ExternalLink, Link2, PlugZap } from "lucide-react";
import { socialLabels } from "@/lib/people";
import type { SocialLink } from "@/types";

/**
 * Social links distinguish three trust levels (WDP §5.2):
 * - Added link: typed in by the user, unverified
 * - Connected: account linked via OAuth (simulated; Phase 3)
 * - Identity verified: applies to the profile itself (badge next to the name)
 */
export function SocialLinks({ links }: { links: SocialLink[] }) {
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map((l) => (
        <li key={`${l.platform}-${l.url}`}>
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium hover:bg-secondary"
          >
            {l.platform === "website" ? <Link2 className="size-3.5" /> : <ExternalLink className="size-3.5" />}
            <span>{socialLabels[l.platform]}</span>
            {l.handle && <span className="text-muted-foreground">{l.handle}</span>}
            {l.authenticated ? (
              <span
                className="inline-flex items-center gap-0.5 text-success"
                title="Account connected (simulated OAuth)"
              >
                <PlugZap className="size-3" />
                <span className="sr-only">Connected account</span>
              </span>
            ) : (
              <span className="sr-only">Added link, not verified</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function TrustLegend() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <BadgeCheck className="size-3.5 text-info" /> Identity verified
      </span>
      <span className="inline-flex items-center gap-1">
        <PlugZap className="size-3.5 text-success" /> Connected account
      </span>
      <span className="inline-flex items-center gap-1">
        <ExternalLink className="size-3.5" /> Added link (unverified)
      </span>
    </p>
  );
}
