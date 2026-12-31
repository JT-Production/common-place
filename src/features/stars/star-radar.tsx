"use client";
import Link from "next/link";
import { Info, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { relative } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import {
  capText,
  levelFor,
  radarValues,
  STAR_CATEGORY_ORDER,
  type StarConfig,
  type StarEvent,
  type StarTotals,
} from "@/lib/backend/stars";
import { useStarConfig, useStarEvents, useStarTotals } from "./use-stars";

/* ───────────── Radar chart (pure SVG) ───────────── */

const W = 360;
const H = 250;
const CX = W / 2;
const CY = 128;
const R = 82;

const point = (i: number, n: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;
};
const poly = (vals: number[], r: number) =>
  vals
    .map((v, i) =>
      point(i, vals.length, r * v)
        .map((n) => n.toFixed(1))
        .join(","),
    )
    .join(" ");

export function RadarChart({
  axes,
  label,
  className,
}: {
  axes: { key: string; label: string; value: number }[];
  label: string;
  className?: string;
}) {
  const n = axes.length;
  const empty = axes.every((a) => a.value === 0);
  // A small starter shape so a new profile still shows a radar, not nothing.
  const vals = axes.map((a) => Math.max(a.value, empty ? 0.06 : 0.05));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("h-auto w-full", className)} role="img" aria-label={label}>
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={poly(Array(n).fill(1), R * ring)}
          fill={ring === 1 ? "var(--secondary)" : "none"}
          stroke="var(--border)"
          strokeWidth={1}
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, n, R);
        return <line key={a.key} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--border)" strokeWidth={1} />;
      })}
      <polygon
        points={poly(vals, R)}
        fill="var(--lime)"
        fillOpacity={empty ? 0.35 : 0.75}
        stroke="var(--foreground)"
        strokeWidth={1.75}
        strokeLinejoin="round"
        className="transition-all duration-700"
      />
      {vals.map((v, i) => {
        const [x, y] = point(i, n, R * v);
        return <circle key={axes[i]!.key} cx={x} cy={y} r={2.75} fill="var(--foreground)" />;
      })}
      {axes.map((a, i) => {
        const [x, y] = point(i, n, R + 16);
        const anchor = Math.abs(x - CX) < 4 ? "middle" : x > CX ? "start" : "end";
        return (
          <text
            key={a.key}
            x={x}
            y={y + (y < CY - 10 ? -2 : y > CY + 10 ? 10 : 4)}
            textAnchor={anchor}
            fontSize={11.5}
            fill="var(--muted-foreground)"
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

/* ───────────── "How stars work" ───────────── */

export function HowStarsWork({ config, trigger }: { config: StarConfig; trigger?: React.ReactNode }) {
  const cats = new Map(config.categories.map((c) => [c.key, c.label]));
  const rules = config.rules.filter((r) => r.enabled && r.points > 0);
  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="sm" className="-mr-2 h-8 text-xs">
            <Info /> How it works
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        title="How stars work"
        description="Stars grow as you participate on Commonplace. They reward doing things, not time left open."
      >
        <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
          {STAR_CATEGORY_ORDER.map((key) => {
            const list = rules.filter((r) => r.category === key);
            if (list.length === 0) return null;
            return (
              <section key={key}>
                <h3 className="font-sans text-xs font-semibold tracking-normal text-muted-foreground uppercase">
                  {cats.get(key) ?? key}
                </h3>
                <ul className="mt-2 divide-y rounded-2xl border">
                  {list.map((r) => (
                    <li key={r.activity} className="flex items-start gap-3 p-3">
                      <span className="mt-0.5 inline-flex min-w-11 items-center justify-center gap-0.5 rounded-full bg-lime-soft px-2 py-0.5 text-xs font-semibold tabular">
                        +{r.points}
                        <Star className="size-3 fill-current" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{r.label}</p>
                        <p className="text-xs text-muted-foreground">{r.description}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{capText(r)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <section>
            <h3 className="font-sans text-xs font-semibold tracking-normal text-muted-foreground uppercase">Levels</h3>
            <p className="mt-2 text-sm">
              {config.levels
                .slice()
                .sort((a, b) => a.level - b.level)
                .map((l) => `${l.name} (${l.min_points})`)
                .join(" · ")}
            </p>
          </section>
          <div className="space-y-1.5 rounded-2xl bg-secondary p-3 text-xs text-muted-foreground">
            <p>
              Stars are counted after an action is saved. Undoing it (deleting a post, unfollowing) removes its stars,
              and stars earned through spam or fake activity can be removed.
            </p>
            <p>
              Stars show participation, not quality, trustworthiness or reach. They can&apos;t be bought, have no cash
              value, and never affect Raise reviews or funding.
            </p>
            <p>Anyone can see your level and radar. Your activity history is only visible to you.</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Profile card ───────────── */

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export function StarRadarCard({
  userId,
  name,
  isOwner,
  className,
}: {
  userId: string;
  name: string;
  isOwner: boolean;
  className?: string;
}) {
  const config = useStarConfig();
  const totals = useStarTotals(userId, isOwner);
  const events = useStarEvents(userId, isOwner, 5);

  if (config.isPending || totals.isPending) {
    return <Skeleton className={cn("h-80 w-full rounded-3xl", className)} />;
  }
  if (config.isError || totals.isError || !config.data) return null; // never break a profile over stars

  return (
    <StarRadarView
      config={config.data}
      totals={totals.data ?? { score: 0, breakdown: {}, updated_at: null }}
      events={isOwner ? events.data : undefined}
      name={name}
      isOwner={isOwner}
      className={className}
    />
  );
}

export function StarRadarView({
  config,
  totals,
  events,
  name,
  isOwner,
  className,
}: {
  config: StarConfig;
  totals: StarTotals;
  events?: StarEvent[];
  name: string;
  isOwner: boolean;
  className?: string;
}) {
  const axes = radarValues(totals, config.categories);
  const lv = levelFor(totals.score, config.levels);
  const ruleLabel = new Map(config.rules.map((r) => [r.activity, r.label]));
  const isNew = totals.score === 0;
  const who = isOwner ? "Your" : `${firstName(name)}'s`;
  const summary =
    `${who} Star Radar: Level ${lv.level}, ${lv.name}, ${totals.score} ${totals.score === 1 ? "star" : "stars"}. ` +
    axes.map((a) => `${a.label} ${Math.round(a.value * 100)}%`).join(", ") +
    ".";

  return (
    <section
      id="stars"
      className={cn("scroll-mt-24 rounded-3xl border bg-card p-5", className)}
      aria-labelledby="stars-h"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="stars-h" className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal">
          <Sparkles className="size-4" /> Star Radar
        </h2>
        <HowStarsWork config={config} />
      </div>

      <RadarChart axes={axes} label={summary} className="mx-auto mt-1 max-w-[320px]" />

      <div className="mt-1 flex items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-2xl font-semibold tabular">
            <Star className="size-5 fill-lime stroke-foreground" aria-hidden />
            {totals.score}
            <span className="text-sm font-normal text-muted-foreground">{totals.score === 1 ? "star" : "stars"}</span>
          </p>
        </div>
        <span className="rounded-full bg-lime px-3 py-1 text-xs font-semibold text-lime-foreground">
          Level {lv.level} · {lv.name}
        </span>
      </div>

      <div className="mt-3">
        <div
          className="h-1.5 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label={lv.next ? `Progress to Level ${lv.next.level}` : "Top level reached"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(lv.progress * 100)}
        >
          <div
            className="h-full rounded-full bg-foreground transition-all"
            style={{ width: `${lv.progress * 100}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {lv.next
            ? `${lv.toNext} ${lv.toNext === 1 ? "star" : "stars"} to Level ${lv.next.level} · ${lv.next.name}`
            : "Top level reached"}
        </p>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        {isOwner
          ? "Your stars grow as you participate on Commonplace."
          : `${firstName(name)}'s stars grow as they participate on Commonplace.`}
      </p>

      {isNew && isOwner && (
        <div className="mt-3 rounded-2xl bg-lime-soft p-3 text-sm">
          <p className="font-medium">Earn your first stars</p>
          <ul className="mt-1.5 space-y-1 text-[13px]">
            <li>
              <Link href="/profile/edit" className="underline underline-offset-2">
                Complete your profile
              </Link>{" "}
              — photo, headline, bio, interests and skills
            </li>
            <li>
              <Link href="/profile/edit#work" className="underline underline-offset-2">
                Add work to your portfolio
              </Link>
            </li>
            <li>
              <Link href="/feed" className="underline underline-offset-2">
                Post or comment in the feed
              </Link>
            </li>
            <li>
              <Link href="/discover?tab=people" className="underline underline-offset-2">
                Follow creators
              </Link>
            </li>
          </ul>
        </div>
      )}
      {isNew && !isOwner && (
        <p className="mt-2 text-xs text-muted-foreground">{firstName(name)} is just getting started.</p>
      )}

      {isOwner && events && events.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <h3 className="font-sans text-xs font-semibold tracking-normal text-muted-foreground">Recent stars</h3>
          <ul className="mt-2 space-y-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-start gap-2.5 text-sm">
                <span
                  className={cn(
                    "mt-px inline-flex min-w-9 justify-center rounded-full px-1.5 text-xs font-semibold tabular",
                    e.reversed_at ? "bg-secondary text-muted-foreground line-through" : "bg-lime-soft",
                  )}
                >
                  +{e.points}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block", e.reversed_at && "text-muted-foreground")}>
                    {ruleLabel.get(e.activity) ?? e.activity}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {relative(e.created_at)}
                    {e.reversed_at && ` · removed${e.reversed_reason ? `: ${e.reversed_reason}` : ""}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Compact "★ 42 · Shine" chip for profile headers; links to the full radar. */
export function StarChip({ userId }: { userId: string }) {
  const config = useStarConfig();
  const totals = useStarTotals(userId);
  if (!config.data || !totals.data) return null;
  const lv = levelFor(totals.data.score, config.data.levels);
  return (
    <a
      href="#stars"
      className="inline-flex items-center gap-1 rounded-full bg-lime-soft px-2.5 py-1 text-xs font-semibold hover:bg-lime"
      aria-label={`${totals.data.score} stars, Level ${lv.level} ${lv.name}. See Star Radar`}
    >
      <Star className="size-3.5 fill-lime stroke-foreground" aria-hidden />
      <span className="tabular">{totals.data.score}</span>
      <span className="font-normal text-muted-foreground">· {lv.name}</span>
    </a>
  );
}
