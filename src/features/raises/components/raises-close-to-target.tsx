"use client";
import Link from "next/link";
import { useMemo } from "react";
import { CompactRaiseCard } from "@/components/shared/raise-card";
import { usePublicRaises } from "@/features/raises/use-raises";

/** Feed sidebar: live Raises closest to their target (newest first while nothing has been raised yet). */
export function RaisesCloseToTarget() {
  const { raises, ready } = usePublicRaises();
  const list = useMemo(
    () =>
      raises
        .filter((r) => r.status === "active")
        .sort((a, b) => b.raised / (b.goal || 1) - a.raised / (a.goal || 1))
        .slice(0, 3),
    [raises],
  );
  return (
    <section className="rounded-3xl border bg-card p-4">
      <h2 className="px-1 font-sans text-sm font-semibold tracking-normal">
        {list.some((r) => r.raised > 0) ? "Raises close to target" : "Live Raises"}
      </h2>
      <div className="mt-2">
        {list.map((r) => (
          <CompactRaiseCard key={r.id} raise={r} />
        ))}
        {ready && list.length === 0 && (
          <p className="px-1 py-2 text-sm text-muted-foreground">
            No live Raises yet.{" "}
            <Link href="/create-raise" className="font-medium text-foreground underline">
              Start one
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
