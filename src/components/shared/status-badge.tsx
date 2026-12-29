import { CheckCircle2, Clock, FileEdit, XCircle, Ban, CircleDot, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ContributionStatus, FulfilmentStage, RaiseStatus } from "@/types";
import { fulfilmentLabels } from "@/config/fulfilment";

/** Status always pairs colour with an icon + label (never colour alone). */
const raiseMap: Record<
  RaiseStatus,
  { label: string; tone: "success" | "warning" | "info" | "neutral" | "danger" | "lime"; Icon: typeof Clock }
> = {
  active: { label: "Live", tone: "success", Icon: CircleDot },
  pending: { label: "In review", tone: "warning", Icon: Clock },
  draft: { label: "Draft", tone: "neutral", Icon: FileEdit },
  completed: { label: "Funded", tone: "lime", Icon: CheckCircle2 },
  unsuccessful: { label: "Refunded", tone: "neutral", Icon: RotateCcw },
  rejected: { label: "Changes requested", tone: "danger", Icon: Ban },
  cancelled: { label: "Cancelled", tone: "neutral", Icon: XCircle },
};
export function RaiseStatusBadge({ status }: { status: RaiseStatus }) {
  const { label, tone, Icon } = raiseMap[status];
  return (
    <Badge tone={tone}>
      <Icon />
      {label}
    </Badge>
  );
}

const contribMap: Record<
  ContributionStatus,
  { label: string; tone: "success" | "warning" | "danger" | "neutral"; Icon: typeof Clock }
> = {
  succeeded: { label: "Succeeded", tone: "success", Icon: CheckCircle2 },
  pending: { label: "Pending", tone: "warning", Icon: Clock },
  failed: { label: "Failed", tone: "danger", Icon: XCircle },
  refunded: { label: "Refunded", tone: "neutral", Icon: RotateCcw },
};
export function ContributionStatusBadge({ status }: { status: ContributionStatus }) {
  const { label, tone, Icon } = contribMap[status];
  return (
    <Badge tone={tone}>
      <Icon />
      {label}
    </Badge>
  );
}

const generic: Record<string, "success" | "warning" | "info" | "neutral" | "danger"> = {
  open: "warning",
  investigating: "info",
  resolved: "success",
  dismissed: "neutral",
  awaiting_reply: "info",
  submitted: "info",
  under_review: "warning",
  rejected: "danger",
  verified: "success",
  unverified: "neutral",
  active: "success",
  restricted: "warning",
  suspended: "danger",
  high: "danger",
  medium: "warning",
  low: "neutral",
  paid: "success",
  scheduled: "info",
  on_hold: "warning",
  pending: "warning",
  shortlisted: "info",
  accepted: "success",
  completed: "success",
  withdrawn: "neutral",
  draft: "neutral",
  closed: "neutral",
  unpublished: "neutral",
  paused: "warning",
  approved: "success",
  declined: "danger",
  vendor_assignment: "warning",
  procurement: "info",
  in_delivery: "info",
  delivered: "success",
  fulfilled: "success",
  refunding: "warning",
  refunded: "neutral",
  awaiting_target: "neutral",
  expired: "neutral",
  unavailable: "danger",
  trusted: "success",
  probation: "warning",
  duplicate: "neutral",
  actioned: "success",
  replied: "info",
  admin: "info",
  onboarding: "neutral",
  // MVP payouts & proof
  awaiting_proof: "info",
  proof_posted: "warning",
  proof_accepted: "success",
  overdue: "danger",
  flagged: "danger",
};
export function StatusPill({ value }: { value: string }) {
  return (
    <Badge tone={generic[value] ?? "neutral"} className="capitalize">
      {value.replace(/_/g, " ")}
    </Badge>
  );
}

export function FulfilmentBadge({ stage }: { stage: FulfilmentStage }) {
  return <Badge tone={generic[stage] ?? "neutral"}>{fulfilmentLabels[stage]}</Badge>;
}
