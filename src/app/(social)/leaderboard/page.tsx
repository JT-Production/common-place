import Link from "next/link";
import type { Metadata } from "next";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Icon } from "@/components/shared/icon";
import { LeaderboardTable } from "@/features/leaderboard/leaderboard-table";
import { badges } from "@/mocks/badges";
import { BACKEND } from "@/config/backend";
import { LiveLeaderboard } from "@/features/leaderboard/live-leaderboard";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title="Supporter leaderboard"
        description="Recognising people who show up for others — by how many creators they back and how they take part, never by amount."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {BACKEND ? <LiveLeaderboard /> : <LeaderboardTable />}
        <aside className="space-y-4">
          <section className="rounded-3xl border bg-card p-5">
            <h2 className="font-sans text-sm font-semibold tracking-normal">Badges</h2>
            <ul className="mt-3 space-y-3">
              {badges.map((b) => (
                <li key={b.id} className="flex items-start gap-3 text-sm">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lime-soft">
                    <Icon name={b.icon} className="size-4" />
                  </span>
                  <span>
                    <span className="block font-medium">{b.label}</span>
                    <span className="block text-xs text-muted-foreground">{b.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <p className="flex gap-2 rounded-2xl bg-sky p-4 text-sm text-sky-foreground">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>
              Only people who opt in appear here. Anonymous contributions never count toward public rankings. Change
              yours in{" "}
              <Link href="/profile/edit" className="font-medium underline">
                profile privacy
              </Link>
              .
            </span>
          </p>
          <p className="px-2 text-xs text-muted-foreground">
            Demo data. Rankings would be computed from completed payment and activity records.
          </p>
        </aside>
      </div>
    </div>
  );
}
