"use client";
import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/shared/icon";
import { supporters } from "@/mocks/supporters";
import { getBadge } from "@/mocks/badges";
import { cn } from "@/lib/utils";

const metrics = [
  { id: "creatorsSupported", label: "Creators supported", short: "Creators" },
  { id: "raisesSupported", label: "Raises backed", short: "Raises" },
  { id: "communityActions", label: "Community participation", short: "Actions" },
] as const;
type Metric = (typeof metrics)[number]["id"];

export function LeaderboardTable() {
  const [metric, setMetric] = useState<Metric>("creatorsSupported");
  const ranked = supporters.filter((s) => s.public).sort((a, b) => b[metric] - a[metric]);
  const m = metrics.find((x) => x.id === metric)!;
  return (
    <section className="min-w-0 space-y-4">
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Rank by" className="inline-flex gap-1 rounded-full bg-secondary p-1">
          {metrics.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={metric === x.id}
              onClick={() => setMetric(x.id)}
              className={cn(
                "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                metric === x.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {/* Podium */}
      <ol className="grid gap-3 sm:grid-cols-3">
        {ranked.slice(0, 3).map((s, i) => (
          <li
            key={s.id}
            className={cn(
              "rounded-3xl border p-5",
              i === 0 ? "border-transparent bg-lime text-lime-foreground" : "bg-card",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold tabular">#{i + 1}</span>
              <span className="text-2xl font-semibold tabular">{s[metric]}</span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Avatar src={s.avatar} name={s.name} className="size-11" />
              <div className="min-w-0">
                {s.username ? (
                  <Link href={`/u/${s.username}`} className="block truncate font-semibold hover:underline">
                    {s.name}
                  </Link>
                ) : (
                  <span className="block truncate font-semibold">{s.name}</span>
                )}
                <span
                  className={cn(
                    "block truncate text-xs",
                    i === 0 ? "text-lime-foreground/70" : "text-muted-foreground",
                  )}
                >
                  {s.location}
                </span>
              </div>
            </div>
            <p className={cn("mt-3 text-xs", i === 0 ? "text-lime-foreground/70" : "text-muted-foreground")}>
              {m.label}
            </p>
          </li>
        ))}
      </ol>

      <div className="overflow-hidden rounded-3xl border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">Supporters ranked by {m.label.toLowerCase()}</caption>
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="w-12 px-4 py-3 font-medium">
                #
              </th>
              <th scope="col" className="px-2 py-3 font-medium">
                Supporter
              </th>
              <th scope="col" className="hidden px-2 py-3 font-medium sm:table-cell">
                Badges
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                {m.short}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {ranked.map((s, i) => (
              <tr key={s.id}>
                <td className="px-4 py-3 text-muted-foreground tabular">{i + 1}</td>
                <td className="px-2 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar src={s.avatar} name={s.name} className="size-8" />
                    <div className="min-w-0">
                      {s.username ? (
                        <Link href={`/u/${s.username}`} className="block truncate font-medium hover:underline">
                          {s.name}
                        </Link>
                      ) : (
                        <span className="block truncate font-medium">{s.name}</span>
                      )}
                      <span className="block truncate text-xs text-muted-foreground">{s.location}</span>
                    </div>
                  </div>
                </td>
                <td className="hidden px-2 py-3 sm:table-cell">
                  <div className="flex gap-1">
                    {s.badges.map((b) => {
                      const badge = getBadge(b);
                      return (
                        badge && (
                          <span
                            key={b}
                            title={badge.label}
                            className="flex size-7 items-center justify-center rounded-lg bg-lime-soft"
                          >
                            <Icon name={badge.icon} className="size-3.5" />
                            <span className="sr-only">{badge.label}</span>
                          </span>
                        )
                      );
                    })}
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular">{s[metric]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
