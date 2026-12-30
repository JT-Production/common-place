import Link from "next/link";
import { SmartImage } from "@/components/shared/smart-image";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { OrgFollowButton } from "@/features/social/org-follow-button";
import { orgKindLabels } from "@/mocks/institutions";
import { opportunitiesByOrg } from "@/mocks/opportunities";
import { formatNumber } from "@/lib/formatters";
import type { Institution } from "@/types";

export function OrgCard({ org, openCount }: { org: Institution; openCount?: number }) {
  const open = openCount ?? opportunitiesByOrg(org.id).filter((o) => o.status === "open").length;
  return (
    <article className="relative overflow-hidden rounded-3xl border bg-card">
      <div className="relative h-24 bg-secondary">
        <SmartImage src={org.cover} alt="" fill sizes="400px" />
      </div>
      <div className="px-5 pb-5">
        <AuthorAvatar
          author={{ type: "org", name: org.name, avatar: org.logo }}
          className="-mt-7 size-14 ring-4 ring-card"
        />
        <h3 className="mt-3 flex items-center gap-1 font-sans text-base font-semibold tracking-normal">
          <Link href={`/org/${org.slug}`} className="hover:underline">
            {org.name}
          </Link>
          {org.verification === "verified" && <VerifiedBadge />}
        </h3>
        <p className="text-sm text-muted-foreground">
          {orgKindLabels[org.kind]}
          {org.location && ` · ${org.location}`}
        </p>
        <p className="mt-2 line-clamp-2 text-sm">{org.tagline}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground tabular">
            <span className="font-semibold text-foreground">{formatNumber(org.followers, true)}</span> followers ·{" "}
            <span className="font-semibold text-foreground">{open}</span> open
          </span>
          <OrgFollowButton orgId={org.id} name={org.name} className="h-8 px-3 text-xs" />
        </div>
      </div>
    </article>
  );
}
