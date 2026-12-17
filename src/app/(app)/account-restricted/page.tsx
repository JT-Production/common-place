import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Account restricted" };
/** Demo of the restricted-account state (e.g. after a report is under investigation). */
export default function RestrictedPage() {
  return (
    <div className="mx-auto max-w-lg py-12 text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-warning-soft text-warning">
        <ShieldAlert className="size-7" />
      </span>
      <h1 className="mt-6 text-2xl font-semibold">Your account is temporarily restricted</h1>
      <p className="mt-2 text-muted-foreground">
        While we review recent activity, you can&apos;t create Raises, post, or apply to opportunities. You can still
        browse and contact support.
      </p>
      <ul className="mx-auto mt-6 max-w-sm space-y-2 rounded-2xl border bg-card p-5 text-left text-sm">
        <li className="flex justify-between">
          <span className="text-muted-foreground">Reason</span>
          <span className="font-medium">Under review</span>
        </li>
        <li className="flex justify-between">
          <span className="text-muted-foreground">Since</span>
          <span className="font-medium">28 Nov 2026</span>
        </li>
        <li className="flex justify-between">
          <span className="text-muted-foreground">Reference</span>
          <span className="font-mono text-xs">REP-302</span>
        </li>
      </ul>
      <div className="mt-8 flex justify-center gap-2">
        <Button asChild>
          <Link href="/support/new">Contact support</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/guidelines">Read guidelines</Link>
        </Button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Demo state page — shown to illustrate the restricted-account experience.
      </p>
    </div>
  );
}
