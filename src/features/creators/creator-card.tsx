import Link from "next/link";
import { SmartImage } from "@/components/shared/smart-image";
import { Avatar } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { FollowButton } from "./follow-button";
import { formatNumber } from "@/lib/formatters";
import { getCategory } from "@/mocks/categories";
import type { Creator } from "@/types";

export function CreatorCard({ creator }: { creator: Creator }) {
  return (
    <article className="relative overflow-hidden rounded-3xl border bg-card">
      <div className="relative h-28 bg-gradient-to-br from-sky to-lime-soft">
        <SmartImage src={creator.cover} alt="" fill sizes="400px" />
      </div>
      <div className="px-5 pb-5">
        <Avatar src={creator.avatar || undefined} name={creator.name} className="-mt-8 size-16 ring-4 ring-card" />
        <h3 className="mt-3 flex items-center gap-1 font-sans text-base font-semibold tracking-normal">
          <Link href={`/u/${creator.username}`} className="hover:underline">
            {creator.name}
          </Link>
          {creator.verified && <VerifiedBadge />}
        </h3>
        <p className="text-sm text-muted-foreground">
          {creator.headline} · {creator.location}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(creator.skills?.length
            ? creator.skills.slice(0, 3)
            : creator.categories.map((c) => getCategory(c)?.name ?? c)
          ).map((s) => (
            <span key={s} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">
              {s}
            </span>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-muted-foreground tabular">
            <span className="font-semibold text-foreground">{formatNumber(creator.followers, true)}</span> followers
          </span>
          <FollowButton creatorId={creator.id} name={creator.name} className="h-8 px-3 text-xs" />
        </div>
      </div>
    </article>
  );
}
