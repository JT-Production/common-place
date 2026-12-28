import Link from "next/link";
import { ExternalLink, Sparkles } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { SmartImage } from "@/components/shared/smart-image";
import { portfolioKinds } from "@/features/profile/portfolio-editor";
import type { WorkEntry } from "./use-work";

const kindLabel = (k: WorkEntry["kind"]) => portfolioKinds.find((x) => x.value === k)?.label.split(" /")[0] ?? k;

/** One piece of portfolio work in Home → Work. The cover links to the creator's Work tab. */
export function WorkCard({ work }: { work: WorkEntry }) {
  const profileHref = work.author.username ? `/u/${work.author.username}?tab=work` : undefined;
  const Cover = (
    <div className="relative aspect-[4/3] bg-gradient-to-br from-sky to-lime-soft">
      {work.cover && (
        <SmartImage
          src={work.cover}
          alt={`${work.title} by ${work.author.name}`}
          fill
          sizes="(max-width:640px) 100vw, 320px"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      )}
      {work.featured && (
        <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-lavender px-2.5 py-1 text-[11px] font-semibold text-[#141414]">
          <Sparkles className="size-3" /> Featured
        </span>
      )}
    </div>
  );

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card">
      {profileHref ? (
        <Link
          href={profileHref}
          aria-label={`${work.title} — view ${work.author.name}'s work`}
          className="overflow-hidden"
        >
          {Cover}
        </Link>
      ) : (
        Cover
      )}
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-muted-foreground">
          {kindLabel(work.kind)} · {work.year}
        </p>
        <h3 className="mt-0.5 font-sans text-[15px] leading-snug font-semibold tracking-normal">{work.title}</h3>
        {work.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{work.description}</p>}
        <div className="mt-auto flex items-center gap-2.5 pt-4">
          <Avatar src={work.author.avatar || undefined} name={work.author.name} className="size-8" />
          <div className="min-w-0 flex-1">
            {profileHref ? (
              <Link href={profileHref} className="flex items-center gap-1 text-sm font-medium hover:underline">
                <span className="truncate">{work.author.name}</span>
                {work.author.verified && <VerifiedBadge />}
              </Link>
            ) : (
              <span className="truncate text-sm font-medium">{work.author.name}</span>
            )}
            <p className="truncate text-xs text-muted-foreground">{work.author.headline}</p>
          </div>
          {work.link && (
            <a
              href={work.link}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              aria-label={`Open ${work.title} (external)`}
              className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <ExternalLink className="size-4" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
