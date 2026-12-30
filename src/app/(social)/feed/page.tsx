import Link from "next/link";
import type { Metadata } from "next";
import { FeedView } from "@/features/social/feed-view";
import { PeopleToFollow } from "@/features/social/people-to-follow";
import { RaisesCloseToTarget } from "@/features/raises/components/raises-close-to-target";
import { ClosingSoon } from "@/features/opportunities/closing-soon";

export const metadata: Metadata = { title: "Home" };

export default function FeedPage() {
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,640px)_320px] xl:justify-center">
      <div className="min-w-0">
        <h1 className="sr-only">Home feed</h1>
        <FeedView />
      </div>
      <aside className="hidden space-y-5 xl:block" aria-label="Suggestions">
        <PeopleToFollow />
        <ClosingSoon />
        <RaisesCloseToTarget />
        <p className="px-2 text-xs text-muted-foreground">
          Demo content. Messaging is planned for a later phase.{" "}
          <Link href="/guidelines" className="underline">
            Community guidelines
          </Link>
        </p>
      </aside>
    </div>
  );
}
