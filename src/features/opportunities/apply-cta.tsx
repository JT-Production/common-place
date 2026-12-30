"use client";
import Link from "next/link";
import { ExternalLink, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/shared/status-badge";
import { useSession } from "@/stores/session-store";
import { useOpportunities, withDecisions } from "@/stores/opportunity-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { applications } from "@/mocks/applications";
import { withNext } from "@/lib/redirect";
import { BACKEND } from "@/config/backend";
import { todayIso, formatDate } from "@/lib/formatters";
import { useMyDbApplications } from "./use-db-opportunities";
import type { Opportunity } from "@/types";

/** Apply button that knows whether you've already applied (seeded or local). */
export function ApplyCta({ opportunity: o }: { opportunity: Opportunity }) {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const local = useOpportunities((s) => s.localApplications);
  const decisions = useOpportunities((s) => s.decisions);
  const localStatus = useOpportunities((s) => s.opportunityStatus[o.id]);
  const status = (BACKEND ? undefined : localStatus) ?? o.status;
  const dbApps = useMyDbApplications();
  if (!hydrated || (BACKEND && dbApps.isLoading)) return <div className="h-12" />;
  const mine = BACKEND
    ? dbApps.data?.find((a) => a.opportunityId === o.id)
    : user
      ? [...local, ...applications].find((a) => a.opportunityId === o.id && a.applicantId === user.id)
      : undefined;
  const app = mine ? (BACKEND ? mine : withDecisions(mine, decisions)) : undefined;

  if (app)
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm">
          <span>You applied</span>
          <StatusPill value={app.status} />
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href={`/applications/${app.id}`}>
            <FileCheck2 /> View application
          </Link>
        </Button>
      </div>
    );
  if (status !== "open")
    return (
      <Button disabled className="w-full" size="lg">
        Applications closed
      </Button>
    );
  if (BACKEND && o.opensAt > todayIso())
    return (
      <Button disabled className="w-full" size="lg">
        Opens {formatDate(o.opensAt)}
      </Button>
    );
  if (user?.accountType === "institution")
    return (
      <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
        Institution accounts can&apos;t apply to opportunities.
      </p>
    );
  if (!o.applyOnPlatform && o.externalUrl)
    return (
      <Button asChild variant="lime" size="lg" className="w-full">
        <a href={o.externalUrl} target="_blank" rel="noopener noreferrer">
          Apply on the organisation&apos;s site <ExternalLink />
        </a>
      </Button>
    );
  const href = `/opportunities/${o.slug}/apply`;
  return (
    <Button asChild variant="lime" size="lg" className="w-full">
      <Link href={user ? href : withNext("/sign-up", href)}>{user ? "Apply now" : "Join to apply"}</Link>
    </Button>
  );
}
