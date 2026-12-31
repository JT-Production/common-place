"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RotateCcw, Save, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { ErrorState } from "@/components/shared/states";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { getSupabase } from "@/lib/supabase/client";
import { relative } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import {
  adminReverseStarEvent,
  adminStarTop,
  adminUpdateStarCategory,
  adminUpdateStarLevel,
  adminUpdateStarRule,
  capText,
  fetchStarEvents,
  fetchStarTotals,
  levelFor,
  starErrorMessage,
  type StarCategory,
  type StarLevel,
  type StarRule,
} from "@/lib/backend/stars";
import { starKeys, useStarConfig } from "@/features/stars/use-stars";

const sb = () => getSupabase()!;

/** Empty input = no cap. */
const capValue = (s: string): number | null => (s.trim() === "" ? null : Math.max(0, Math.floor(Number(s))));
const capInput = (n: number | null) => (n == null ? "" : String(n));

export function LiveStarsAdmin() {
  const config = useStarConfig();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["stars"] });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Star Radar"
        description="What earns stars, how many, and the caps that stop gaming. Changes apply immediately — no app release needed. Existing awards keep the points they were given."
      />
      {config.isPending ? (
        <Skeleton className="h-96 w-full rounded-3xl" />
      ) : config.isError || !config.data ? (
        <ErrorState onRetry={() => config.refetch()} />
      ) : (
        <>
          <section aria-labelledby="rules-h" className="space-y-3">
            <h2 id="rules-h" className="text-base font-semibold">
              Activities
            </h2>
            <p className="text-sm text-muted-foreground">
              Caps count awards (not points). Leave a cap empty for no limit. Days and weeks run in UTC.
            </p>
            <div className="space-y-3">
              {config.data.rules.map((r) => (
                <RuleRow key={`${r.activity}-${r.updated_at}`} rule={r} onSaved={refresh} />
              ))}
            </div>
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <LevelsEditor levels={config.data.levels} onSaved={refresh} />
            <AxesEditor categories={config.data.categories} onSaved={refresh} />
          </div>
          <TopEarners />
          <p className="rounded-2xl bg-secondary p-4 text-xs text-muted-foreground">
            Stars represent participation only. They aren&apos;t shown in Raise review, can&apos;t be bought and have no
            cash value. To remove stars earned through spam or fraud, open the member in Users → Stars.
          </p>
        </>
      )}
    </div>
  );
}

function RuleRow({ rule, onSaved }: { rule: StarRule; onSaved: () => void }) {
  const [points, setPoints] = useState(String(rule.points));
  const [daily, setDaily] = useState(capInput(rule.daily_cap));
  const [weekly, setWeekly] = useState(capInput(rule.weekly_cap));
  const [lifetime, setLifetime] = useState(capInput(rule.lifetime_cap));
  const [enabled, setEnabled] = useState(rule.enabled);
  const [busy, setBusy] = useState(false);
  const next = {
    activity: rule.activity,
    points: Math.floor(Number(points)),
    daily_cap: capValue(daily),
    weekly_cap: capValue(weekly),
    lifetime_cap: capValue(lifetime),
    enabled,
  };
  const dirty =
    next.points !== rule.points ||
    next.daily_cap !== rule.daily_cap ||
    next.weekly_cap !== rule.weekly_cap ||
    next.lifetime_cap !== rule.lifetime_cap ||
    next.enabled !== rule.enabled;
  const invalid = !Number.isFinite(next.points) || next.points < 0 || next.points > 100;
  const id = (k: string) => `${rule.activity}-${k}`;

  const save = async () => {
    setBusy(true);
    try {
      await adminUpdateStarRule(sb(), next);
      toast.success(`Saved “${rule.label}”`);
      onSaved();
    } catch (e) {
      toast.error("Couldn't save", { description: starErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className={cn("p-4", !enabled && "opacity-70")}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="min-w-0 lg:w-72">
          <p className="text-sm font-semibold">{rule.label}</p>
          <p className="text-xs text-muted-foreground">{rule.description}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Now: +{rule.points} · {capText(rule)}
          </p>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["points", "Stars", points, setPoints],
              ["daily", "Per day", daily, setDaily],
              ["weekly", "Per week", weekly, setWeekly],
              ["lifetime", "In total", lifetime, setLifetime],
            ] as const
          ).map(([k, label, value, set]) => (
            <label key={k} htmlFor={id(k)} className="text-xs text-muted-foreground">
              {label}
              <Input
                id={id(k)}
                type="number"
                min={0}
                max={k === "points" ? 100 : undefined}
                inputMode="numeric"
                placeholder={k === "points" ? "0" : "No cap"}
                value={value}
                onChange={(e) => set(e.target.value)}
                className="mt-1 h-10 tabular"
              />
            </label>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 lg:w-48 lg:justify-end">
          <label htmlFor={id("on")} className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch id={id("on")} checked={enabled} onCheckedChange={setEnabled} />
            {enabled ? "On" : "Off"}
          </label>
          <Button size="sm" onClick={save} disabled={!dirty || invalid || busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Save
          </Button>
        </div>
      </div>
    </Card>
  );
}

function LevelsEditor({ levels, onSaved }: { levels: StarLevel[]; onSaved: () => void }) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">Levels</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Cumulative. Each level needs more stars than the one before. Names should describe participation, not quality.
      </p>
      <ul className="mt-4 space-y-2">
        {levels.map((l) => (
          <LevelRow key={`${l.level}-${l.name}-${l.min_points}`} level={l} onSaved={onSaved} />
        ))}
      </ul>
    </Card>
  );
}

function LevelRow({ level, onSaved }: { level: StarLevel; onSaved: () => void }) {
  const [name, setName] = useState(level.name);
  const [min, setMin] = useState(String(level.min_points));
  const [busy, setBusy] = useState(false);
  const dirty = name.trim() !== level.name || Number(min) !== level.min_points;
  return (
    <li className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground">Level {level.level}</span>
      <Input
        aria-label={`Level ${level.level} name`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-9 min-w-0 flex-1"
      />
      <Input
        aria-label={`Level ${level.level} starts at (stars)`}
        type="number"
        min={0}
        value={min}
        disabled={level.level === 1}
        onChange={(e) => setMin(e.target.value)}
        className="h-9 w-24 tabular"
      />
      <Button
        size="sm"
        variant="outline"
        disabled={!dirty || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await adminUpdateStarLevel(sb(), {
              level: level.level,
              name: name.trim(),
              min_points: Math.floor(Number(min)),
            });
            toast.success(`Level ${level.level} saved`);
            onSaved();
          } catch (e) {
            toast.error("Couldn't save", { description: starErrorMessage(e) });
          } finally {
            setBusy(false);
          }
        }}
        aria-label={`Save level ${level.level}`}
      >
        {busy ? <Loader2 className="animate-spin" /> : <Save />}
      </Button>
    </li>
  );
}

function AxesEditor({ categories, onSaved }: { categories: StarCategory[]; onSaved: () => void }) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">Radar axes</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        How many stars from each area fill that point of the radar. Only changes the drawing, not scores.
      </p>
      <ul className="mt-4 space-y-2">
        {categories.map((c) => (
          <AxisRow key={`${c.key}-${c.full_at}`} cat={c} onSaved={onSaved} />
        ))}
      </ul>
    </Card>
  );
}

function AxisRow({ cat, onSaved }: { cat: StarCategory; onSaved: () => void }) {
  const [full, setFull] = useState(String(cat.full_at));
  const [busy, setBusy] = useState(false);
  const dirty = Number(full) !== cat.full_at;
  return (
    <li className="flex items-center gap-2">
      <span className="min-w-0 flex-1 text-sm">{cat.label}</span>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        Full at
        <Input
          type="number"
          min={1}
          value={full}
          onChange={(e) => setFull(e.target.value)}
          className="h-9 w-24 tabular"
          aria-label={`${cat.label}: stars to fill the axis`}
        />
      </label>
      <Button
        size="sm"
        variant="outline"
        disabled={!dirty || busy || !(Number(full) >= 1)}
        onClick={async () => {
          setBusy(true);
          try {
            await adminUpdateStarCategory(sb(), cat.key, Math.floor(Number(full)));
            toast.success(`${cat.label} saved`);
            onSaved();
          } catch (e) {
            toast.error("Couldn't save", { description: starErrorMessage(e) });
          } finally {
            setBusy(false);
          }
        }}
        aria-label={`Save ${cat.label}`}
      >
        {busy ? <Loader2 className="animate-spin" /> : <Save />}
      </Button>
    </li>
  );
}

function TopEarners() {
  const [days, setDays] = useState(7);
  const q = useQuery({ queryKey: ["stars", "admin-top", days], queryFn: () => adminStarTop(sb(), days) });
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Most stars recently</h2>
          <p className="text-xs text-muted-foreground">For spotting unusual activity. Not shown to members.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-secondary p-1">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-xs font-medium",
                days === d ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
              aria-pressed={days === d}
            >
              {d === 1 ? "24h" : `${d} days`}
            </button>
          ))}
        </div>
      </div>
      {q.isPending ? (
        <Skeleton className="mt-4 h-40 w-full rounded-2xl" />
      ) : q.isError ? (
        <p className="mt-4 text-sm text-muted-foreground">Couldn&apos;t load: {(q.error as Error).message}</p>
      ) : (q.data ?? []).length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No stars earned in this period.</p>
      ) : (
        <ol className="mt-4 divide-y">
          {q.data!.map((u, i) => (
            <li key={u.user_id}>
              <Link
                href={`/admin/users/${u.user_id}`}
                className="flex items-center gap-3 py-2.5 text-sm hover:opacity-80"
              >
                <span className="w-5 text-xs text-muted-foreground tabular">{i + 1}</span>
                <Avatar src={u.avatar_url ?? ""} name={u.name} className="size-8" />
                <span className="min-w-0 flex-1 truncate">
                  {u.name || "Member"}
                  {u.username && <span className="text-muted-foreground"> @{u.username}</span>}
                </span>
                <span className="text-xs text-muted-foreground tabular">{u.events} awards</span>
                <span className="w-16 text-right font-semibold tabular">+{u.points}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/** Admin → Users → member: their score and ledger, with reversal for spam or fraud. */
export function AdminUserStars({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const config = useStarConfig();
  const totals = useQuery({ queryKey: starKeys.totals(userId), queryFn: () => fetchStarTotals(sb(), userId) });
  const events = useQuery({
    queryKey: [...starKeys.events(userId), "admin"],
    queryFn: () => fetchStarEvents(sb(), userId, 40),
  });
  const labels = new Map((config.data?.rules ?? []).map((r) => [r.activity, r.label]));
  const lv = config.data && totals.data ? levelFor(totals.data.score, config.data.levels) : null;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4" /> Stars
        </h2>
        {totals.data && lv && (
          <span className="inline-flex items-center gap-1 text-sm font-semibold tabular">
            <Star className="size-4 fill-lime stroke-foreground" /> {totals.data.score}
            <span className="font-normal text-muted-foreground">
              · Level {lv.level} {lv.name}
            </span>
          </span>
        )}
      </div>
      {events.isPending ? (
        <Skeleton className="mt-3 h-24 w-full rounded-2xl" />
      ) : (events.data ?? []).length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No stars yet.</p>
      ) : (
        <ul className="mt-3 max-h-80 divide-y overflow-y-auto pr-1">
          {events.data!.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
              <span
                className={cn(
                  "inline-flex min-w-10 justify-center rounded-full px-1.5 text-xs font-semibold tabular",
                  e.reversed_at ? "bg-secondary text-muted-foreground line-through" : "bg-lime-soft",
                )}
              >
                +{e.points}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{labels.get(e.activity) ?? e.activity}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {relative(e.created_at)} · {e.source_key}
                  {e.reversed_at && ` · removed: ${e.reversed_reason ?? ""}`}
                </span>
              </span>
              {!e.reversed_at && (
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost" className="h-8 text-xs" aria-label="Remove these stars">
                      <RotateCcw /> Remove
                    </Button>
                  }
                  title="Remove these stars?"
                  description={`${labels.get(e.activity) ?? e.activity} · +${e.points}. The member sees the reason in their history.`}
                  confirmLabel="Remove stars"
                  destructive
                  requireReason
                  reasonLabel="Reason (shown to the member and recorded in the audit log)"
                  onConfirm={async (reason) => {
                    try {
                      await adminReverseStarEvent(sb(), e.id, reason);
                      toast.success("Stars removed");
                      await qc.invalidateQueries({ queryKey: ["stars"] });
                    } catch (err) {
                      toast.error("Couldn't remove", { description: starErrorMessage(err) });
                      return false;
                    }
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
