import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { SmartImage } from "./smart-image";
import { SaveButton } from "./save-button";
import { RaiseProgress } from "./raise-progress";
import { CreatorInline } from "./creator-avatar";
import { RaiseStatusBadge } from "./status-badge";
import { getCategory } from "@/mocks/categories";
import { formatMoney, percent, daysLeft } from "@/lib/formatters";
import { Progress } from "@/components/ui/progress";
import type { RaiseWithCreator } from "@/services/types";
import { cn } from "@/lib/utils";

/** Standard discovery card — image-led, inspired by the donation app reference. */
export function RaiseCard({
  raise,
  priority,
  className,
}: {
  raise: RaiseWithCreator;
  priority?: boolean;
  className?: string;
}) {
  const cat = getCategory(raise.categorySlug);
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-3xl border bg-card p-2 transition-shadow hover:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.15)]",
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-[18px]">
        <SmartImage
          src={raise.image}
          alt=""
          fill
          sizes="(max-width:768px) 100vw, (max-width:1280px) 50vw, 33vw"
          priority={priority}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex gap-1.5">
          {cat && (
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#141414] backdrop-blur">
              {cat.name}
            </span>
          )}
          {raise.status !== "active" && <RaiseStatusBadge status={raise.status} />}
        </div>
        <SaveButton raiseId={raise.id} className="absolute top-3 right-3 z-10" />
      </div>
      <div className="flex flex-1 flex-col gap-3 px-2.5 pt-3.5 pb-2.5">
        <CreatorInline creator={raise.creator} />
        <h3 className="line-clamp-2 text-[16px] leading-snug font-semibold tracking-tight">
          <Link href={`/raises/${raise.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {raise.title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{raise.excerpt}</p>
        <RaiseProgress raise={raise} className="mt-auto pt-1" />
      </div>
    </article>
  );
}

/** Large featured card with overlay — bento hero on Home/Explore. */
export function FeaturedRaiseCard({ raise, className }: { raise: RaiseWithCreator; className?: string }) {
  const pct = percent(raise.raised, raise.goal);
  const left = daysLeft(raise.deadline);
  return (
    <article
      className={cn(
        "group relative isolate flex min-h-[420px] flex-col justify-end overflow-hidden rounded-[28px] p-5 text-white sm:p-7",
        className,
      )}
    >
      <SmartImage
        src={raise.image}
        alt=""
        fill
        sizes="(max-width:1024px) 100vw, 60vw"
        priority
        className="-z-10 transition-transform duration-700 group-hover:scale-[1.02]"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-black/0" />
      <SaveButton raiseId={raise.id} className="absolute top-5 right-5 z-10" />
      <span className="absolute top-5 left-5 rounded-full bg-lime px-3 py-1 text-xs font-semibold text-lime-foreground">
        Featured
      </span>
      <div className="max-w-xl">
        <div className="mb-3 flex items-center gap-2 text-sm text-white/80">
          <Image width={80} height={80} src={raise.creator.avatar} alt="" className="size-6 rounded-full" />
          {raise.creator.name}
          <span aria-hidden>·</span>
          <MapPin className="size-3.5" /> {raise.location}
        </div>
        <h3 className="text-2xl leading-tight font-semibold tracking-tight sm:text-[32px]">
          <Link href={`/raises/${raise.slug}`} className="after:absolute after:inset-0">
            {raise.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm text-white/75">{raise.excerpt}</p>
      </div>
      <div className="mt-5 rounded-2xl bg-white/12 p-4 ring-1 ring-white/15 backdrop-blur-md">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xl font-semibold tabular">{formatMoney(raise.raised, raise.currency)}</p>
            <p className="text-xs text-white/70">collected of {formatMoney(raise.goal, raise.currency)}</p>
          </div>
          <p className="text-right text-xs text-white/70">
            <span className="block text-base font-semibold text-white tabular">{pct}%</span>
            {left === 0 ? "Ends today" : `${left} days left`}
          </p>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-lime" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </div>
    </article>
  );
}

/** Dense row card for dashboards and sidebars. */
export function CompactRaiseCard({
  raise,
  href,
  right,
}: {
  raise: RaiseWithCreator;
  href?: string;
  right?: React.ReactNode;
}) {
  const pct = percent(raise.raised, raise.goal);
  return (
    <Link
      href={href ?? `/raises/${raise.slug}`}
      className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-secondary"
    >
      <div className="relative size-14 shrink-0 overflow-hidden rounded-xl">
        <SmartImage src={raise.image} alt="" fill sizes="56px" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{raise.title}</p>
        <p className="truncate text-xs text-muted-foreground">{raise.creator.name}</p>
        <Progress value={pct} className="mt-2 h-1" />
      </div>
      {right ?? <span className="shrink-0 text-sm font-semibold tabular">{pct}%</span>}
    </Link>
  );
}
