import Link from "next/link";
import { Compass, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Shared links to Raises that aren't public (drafts, in review, rejected, cancelled or removed) land here.
 * Nothing about the Raise is revealed — not even whether it exists.
 */
export default function RaiseUnavailable() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary">
        <Lock className="size-6" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">This Raise isn&apos;t available</h1>
      <p className="mt-2 text-muted-foreground">
        The link may be wrong, or the Raise isn&apos;t public — it could still be in review, or it was taken down. If
        it&apos;s yours, sign in and open it from My Raises.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/raises">
            <Compass /> Explore Raises
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/my-raises">My Raises</Link>
        </Button>
      </div>
    </div>
  );
}
