"use client";
import { useQuery } from "@tanstack/react-query";
import { Info, PartyPopper, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DotChart } from "@/components/shared/dot-chart";
import { formatDate, formatNumber } from "@/lib/formatters";
import { getSupabase } from "@/lib/supabase/client";
import { fetchRaiseVisitStats, SOURCE_LABEL } from "@/lib/backend/raise-share";
import { ShareRaisePanel, ShareRaiseButton, type ShareableRaise } from "./share-raise";

/** Creator-only, aggregate link analytics. Visits ≠ contributions; copying a link is never counted. */
export function RaiseShareStats({ raiseId, raise }: { raiseId: string; raise: ShareableRaise }) {
  const q = useQuery({
    queryKey: ["raises", "visits", raiseId],
    queryFn: () => fetchRaiseVisitStats(getSupabase()!, raiseId),
    staleTime: 30_000,
  });
  const s = q.data;
  const max = Math.max(1, ...(s?.by_source ?? []).map((x) => x.visits));
  return (
    <Card>
      <CardHeader className="items-start">
        <div>
          <CardTitle>Link visits</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">People who opened your Raise link, and where from</p>
        </div>
        <ShareRaiseButton raise={raise} variant="full" label="Share" className="h-9" />
      </CardHeader>
      <CardContent>
        {q.isPending ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : q.isError || !s ? (
          <p className="text-sm text-muted-foreground">Couldn&apos;t load visit numbers right now.</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <dl className="grid grid-cols-3 gap-3 tabular">
                {(
                  [
                    ["All time", s.total],
                    ["Last 7 days", s.last7],
                    ["Today", s.today],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-secondary/60 p-3">
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="text-xl font-semibold">{formatNumber(v)}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4">
                <DotChart
                  data={s.daily.map((d) => ({ label: formatDate(d.day, "d MMM"), value: d.visits }))}
                  rows={8}
                  color="var(--chart-2)"
                  highlightLast={1}
                  label="Link visits per day, last 14 days"
                  formatValue={(n) => `${n} ${n === 1 ? "visit" : "visits"}`}
                />
                <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                  <span>{s.daily[0] && formatDate(s.daily[0].day, "d MMM")}</span>
                  <span>Today</span>
                </div>
              </div>
            </div>
            <div>
              <h3 className="font-sans text-xs font-semibold tracking-normal text-muted-foreground">
                Where visits came from
              </h3>
              {s.by_source.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                  No visits yet. Share your link to bring supporters here.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {s.by_source.map((x) => (
                    <li key={x.source} className="text-sm">
                      <div className="flex justify-between gap-2">
                        <span>{SOURCE_LABEL[x.source] ?? x.source}</span>
                        <span className="font-medium tabular">{formatNumber(x.visits)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-chart-2"
                          style={{ width: `${(x.visits / max) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        <p className="mt-5 flex gap-2 text-[11px] text-muted-foreground">
          <Info className="mt-px size-3.5 shrink-0" />
          Each visitor counts once a day; your own visits aren&apos;t counted, and copying the link isn&apos;t a visit.
          We never show who visited. Supporter conversion appears here once contributions open.
        </p>
      </CardContent>
    </Card>
  );
}

/** Shown after approval (from the "Your Raise is live" notification): the moment to share. */
export function RaiseLiveCelebration({ raise, onDismiss }: { raise: ShareableRaise; onDismiss: () => void }) {
  return (
    <section
      className="relative min-w-0 overflow-hidden rounded-3xl border-2 border-foreground bg-lime-soft p-5 sm:p-6"
      aria-labelledby="live-h"
    >
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-3 right-3 size-8"
        onClick={onDismiss}
        aria-label="Dismiss"
      >
        <X />
      </Button>
      <div className="flex items-center gap-3 pr-8">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime">
          <PartyPopper className="size-5" />
        </span>
        <div>
          <h2 id="live-h" className="text-xl font-semibold tracking-tight">
            Your Raise is live
          </h2>
          <p className="text-sm text-muted-foreground">
            Share your link — most supporters arrive from WhatsApp, social media and email.
          </p>
        </div>
      </div>
      <ShareRaisePanel raise={raise} className="mt-5 rounded-2xl bg-card p-4" />
    </section>
  );
}
