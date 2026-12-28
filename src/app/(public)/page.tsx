import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  FileCheck2,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  Sparkles,
  UserRound,
  Rocket,
  Compass,
  HandCoins,
  Megaphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container, SectionHeader } from "@/components/shared/headers";
import { SearchBar } from "@/components/shared/search-bar";
import { CategoryChip, CategoryGrid } from "@/components/shared/category";
import { FeaturedRaiseCard, RaiseCard } from "@/components/shared/raise-card";
import { RaiseGrid } from "@/components/shared/raise-grid";
import { SmartImage } from "@/components/shared/smart-image";
import { VerifiedBadge } from "@/components/shared/creator-avatar";
import { categories } from "@/mocks/categories";
import { creators } from "@/mocks/creators";
import { raisesService, queryRaises } from "@/services/raises.service";
import { BACKEND } from "@/config/backend";
import { getPublicSupabase } from "@/lib/backend/raises-server";
import { fetchFeaturedRaises, fetchRaises } from "@/lib/backend/raises";
import { formatMoney, percent } from "@/lib/formatters";
import { Progress } from "@/components/ui/progress";

/** Real-DB mode: refresh the Raise sections at most once a minute. */
export const revalidate = 60;

export default async function HomePage() {
  const sb = BACKEND ? getPublicSupabase() : null;
  const featured = sb ? await fetchFeaturedRaises(sb, 3).catch(() => []) : raisesService.featured();
  const [hero, ...rest] = featured;
  const newest = sb
    ? await fetchRaises(sb, { sort: "newest", pageSize: 6 })
        .then((p) => p.items)
        .catch(() => [])
    : queryRaises({ sort: "newest", pageSize: 6 }).items;
  const spotlight = sb ? featured[0] : raisesService.byCreator("c7")[0];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 -z-10 h-[680px] bg-hero" />
        <Container className="grid gap-12 pt-12 pb-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-20 lg:pb-24">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-medium ring-1 ring-border">
              <span className="size-1.5 rounded-full bg-funding" /> For builders, creators and communities — anywhere
            </span>
            <h1 className="mt-6 text-[44px] leading-[1.02] font-semibold tracking-[-0.035em] sm:text-6xl lg:text-[68px]">
              Fund what <br className="hidden sm:block" />
              you&apos;re building.
            </h1>
            <p className="mt-5 max-w-lg text-base text-muted-foreground sm:text-lg">
              Share what you&apos;re working on and what you need. Supporters discover you, contribute, and follow every
              step — no big following required.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="lime" size="lg" pill>
                <Link href="/create-raise">
                  Start a Raise <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" pill>
                <Link href="/raises">Explore Raises</Link>
              </Button>
            </div>
            <SearchBar className="mt-10 max-w-lg" />
            <div className="-mx-4 mt-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1">
              {categories.slice(0, 6).map((c) => (
                <CategoryChip key={c.id} category={c} href={`/categories/${c.slug}`} />
              ))}
            </div>
          </div>

          {/* Bento preview — clearly an example Raise */}
          {spotlight && (
            <div className="relative mx-auto w-full max-w-[520px]">
              <div className="grid grid-cols-6 gap-3">
                <div className="relative col-span-6 aspect-[16/11] overflow-hidden rounded-[28px] sm:col-span-4 sm:row-span-2 sm:aspect-auto">
                  <SmartImage
                    src={spotlight.image}
                    alt={spotlight.title}
                    fill
                    priority
                    sizes="(max-width:640px) 100vw, 360px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                  <div className="absolute inset-x-4 bottom-4 text-white">
                    <p className="text-xs text-white/70">Example Raise</p>
                    <p className="mt-0.5 font-display text-lg leading-snug font-semibold">{spotlight.title}</p>
                  </div>
                </div>
                <div className="col-span-3 rounded-3xl bg-lime p-4 text-lime-foreground sm:col-span-2">
                  <HandCoins className="size-5" />
                  <p className="mt-6 font-display text-2xl font-semibold tabular">
                    {percent(spotlight.raised, spotlight.goal)}%
                  </p>
                  <p className="text-xs opacity-70">funded</p>
                </div>
                <div className="col-span-3 rounded-3xl border bg-card p-4 sm:col-span-2">
                  <div className="flex -space-x-2">
                    {[47, 12, 44, 59].map((n) => (
                      <Image
                        width={80}
                        height={80}
                        key={n}
                        src={`https://i.pravatar.cc/80?img=${n}`}
                        alt=""
                        className="size-7 rounded-full ring-2 ring-card"
                      />
                    ))}
                  </div>
                  <p className="mt-5 font-display text-2xl font-semibold tabular">{spotlight.contributors}</p>
                  <p className="text-xs text-muted-foreground">supporters</p>
                </div>
                <div className="col-span-6 rounded-3xl border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <Image
                      width={80}
                      height={80}
                      src={spotlight.creator.avatar}
                      alt=""
                      className="size-10 rounded-full"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-sm font-medium">
                        {spotlight.creator.name} <VerifiedBadge />
                      </p>
                      <p className="text-xs text-muted-foreground">{spotlight.creator.headline}</p>
                    </div>
                    <Button asChild size="sm" pill variant="default">
                      <Link href={`/raises/${spotlight.slug}`}>Support</Link>
                    </Button>
                  </div>
                  <Progress value={percent(spotlight.raised, spotlight.goal)} className="mt-4" />
                  <p className="mt-2 text-xs text-muted-foreground tabular">
                    <span className="font-semibold text-foreground">{formatMoney(spotlight.raised)}</span> of{" "}
                    {formatMoney(spotlight.goal)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </Container>
      </section>

      {featured.length > 0 && (
        <>
          {/* FEATURED */}
          <Container className="py-10">
            <SectionHeader
              title="Featured Raises"
              description="Hand-picked projects with clear plans and regular updates."
              href="/raises"
            />
            <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
              {hero && <FeaturedRaiseCard raise={hero} className="lg:min-h-[560px]" />}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {rest.slice(0, 2).map((r) => (
                  <RaiseCard
                    key={r.id}
                    raise={r}
                    className="lg:flex-row lg:[&>div:first-child]:aspect-auto lg:[&>div:first-child]:w-[44%] lg:[&>div:first-child]:shrink-0"
                  />
                ))}
              </div>
            </div>
          </Container>
        </>
      )}

      {/* CATEGORIES */}
      <Container className="py-14">
        <SectionHeader
          title="Every kind of ambition"
          description="Commonplace is multi-category by design — not built around one industry or one idea of a creator."
          href="/categories"
          linkLabel="All categories"
        />
        <CategoryGrid />
      </Container>

      {/* HOW IT WORKS */}
      <section className="py-14">
        <Container>
          <div className="rounded-[32px] bg-card p-6 ring-1 ring-border sm:p-10">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">How it works</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                  From idea to support in five steps.
                </h2>
                <p className="mt-3 text-muted-foreground">
                  One account lets you create Raises and back others. Core access is free.
                </p>
                <Button asChild variant="outline" pill className="mt-6">
                  <Link href="/how-it-works">
                    Learn more <ArrowRight />
                  </Link>
                </Button>
              </div>
              <ol className="grid gap-3 sm:grid-cols-2">
                {[
                  { Icon: UserRound, t: "Create a profile", d: "Introduce yourself, your skills and your work." },
                  {
                    Icon: Rocket,
                    t: "Publish a Raise",
                    d: "Explain what you're building, your target and how funds will be used.",
                  },
                  {
                    Icon: Compass,
                    t: "Get discovered",
                    d: "Through categories, search, recommendations and a shareable link.",
                  },
                  { Icon: HandCoins, t: "Receive support", d: "People contribute directly to your Raise." },
                  {
                    Icon: Megaphone,
                    t: "Share progress",
                    d: "Post updates so supporters see what they made possible.",
                  },
                ].map(({ Icon, t, d }, i) => (
                  <li key={t} className={`rounded-2xl bg-secondary/60 p-5 ${i === 4 ? "sm:col-span-2" : ""}`}>
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-card">
                        <Icon className="size-4" />
                      </span>
                      <span className="text-xs text-muted-foreground tabular">0{i + 1}</span>
                    </div>
                    <h3 className="mt-4 font-sans text-[15px] font-semibold tracking-normal">{t}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{d}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
      </section>

      {/* CREATOR STORIES */}
      <Container className="py-14">
        <SectionHeader
          title="People building in the open"
          description="Demo creator profiles — illustrative content for this prototype."
        />
        <div className="-mx-4 no-scrollbar flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {creators.slice(0, 4).map((c) => (
            <Link
              key={c.id}
              href={`/u/${c.username}`}
              className="group relative isolate flex aspect-[3/4] w-[72vw] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-[28px] p-4 text-white sm:w-auto"
            >
              <SmartImage
                src={c.cover}
                alt=""
                fill
                sizes="(max-width:640px) 72vw, 25vw"
                className="-z-10 transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <Image
                    width={80}
                    height={80}
                    src={c.avatar}
                    alt=""
                    className="size-9 rounded-full ring-2 ring-white/30"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-sm font-semibold">
                      {c.name}
                      {c.verified && <BadgeCheck className="size-3.5 text-sky" />}
                    </p>
                    <p className="truncate text-xs text-white/70">
                      {c.headline} · {c.location.split(",")[0]}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Container>

      {/* TRUST */}
      <Container className="py-14">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-[28px] bg-sky p-7 text-sky-foreground lg:row-span-2">
            <ShieldCheck className="size-7" />
            <h2 className="mt-6 text-3xl font-semibold tracking-tight">Trust is the product.</h2>
            <p className="mt-3 text-[15px] opacity-80">
              Commonplace is designed so supporters can see exactly what they&apos;re backing, and creators can prove
              progress over time.
            </p>
            <Button asChild variant="default" pill className="mt-8">
              <Link href="/trust-safety">Trust &amp; safety</Link>
            </Button>
          </div>
          {[
            {
              Icon: FileCheck2,
              t: "Reviewed before going live",
              d: "Raises are submitted for review before they're publicly discoverable.",
            },
            {
              Icon: Receipt,
              t: "Fees shown upfront",
              d: "Every applicable fee appears before you confirm a contribution.",
            },
            { Icon: Eye, t: "Funding breakdowns", d: "Each Raise shows how the money is intended to be used." },
            {
              Icon: MessageSquareText,
              t: "Progress updates",
              d: "Creators post updates so supporters can follow what happens next.",
            },
          ].map(({ Icon, t, d }) => (
            <div key={t} className="rounded-[28px] border bg-card p-6">
              <Icon className="size-5 text-muted-foreground" />
              <h3 className="mt-5 font-sans text-base font-semibold tracking-normal">{t}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </Container>

      {newest.length > 0 && (
        <>
          {/* RECENT */}
          <Container className="py-14">
            <SectionHeader
              title="Recently launched"
              description="New Raises across categories."
              href="/raises?sort=newest"
            />
            <RaiseGrid raises={newest} />
          </Container>
        </>
      )}

      {/* CTA */}
      <Container className="py-10">
        <div className="relative overflow-hidden rounded-[32px] bg-[#141414] px-6 py-14 text-white sm:px-14 dark:bg-card dark:ring-1 dark:ring-border">
          <div className="absolute -top-24 -right-24 size-80 rounded-full bg-lime/25 blur-3xl" aria-hidden />
          <Sparkles className="size-6 text-lime" />
          <h2 className="mt-5 max-w-xl text-3xl font-semibold tracking-tight sm:text-5xl">
            You don&apos;t need to be famous to get funded.
          </h2>
          <p className="mt-4 max-w-lg text-white/70">
            Present a credible project, reach supporters, and receive support. It&apos;s free to start.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="lime" size="lg" pill>
              <Link href="/create-raise">Start a Raise</Link>
            </Button>
            <Button asChild size="lg" pill className="bg-white/10 text-white hover:bg-white/20">
              <Link href="/how-it-works">See how it works</Link>
            </Button>
          </div>
        </div>
      </Container>
    </>
  );
}
