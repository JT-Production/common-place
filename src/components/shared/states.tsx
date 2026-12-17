"use client";
import { AlertTriangle, Inbox, Lock, RefreshCw, SearchX, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StateProps = {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
};

function Shell({ title, description, action, className, icon }: StateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl border border-dashed bg-card px-6 py-14 text-center",
        className,
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground [&_svg]:size-5">
        {icon}
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export const EmptyState = (p: StateProps) => <Shell icon={<Inbox />} {...p} />;
export const NoResults = (p: StateProps) => <Shell icon={<SearchX />} {...p} />;
export const PermissionDenied = (p: Partial<StateProps>) => (
  <Shell
    icon={<Lock />}
    title={p.title ?? "You don't have access to this"}
    description={
      p.description ??
      "This area needs a different role. In this demo, roles are simulated — real access control happens on the server."
    }
    {...p}
  />
);
export function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this. Please try again.",
  onRetry,
  network,
  className,
}: Partial<StateProps> & { onRetry?: () => void; network?: boolean }) {
  return (
    <Shell
      className={className}
      icon={network ? <WifiOff /> : <AlertTriangle />}
      title={network ? "You're offline" : title}
      description={network ? "Check your connection and try again." : description}
      action={
        onRetry && (
          <Button variant="outline" onClick={onRetry}>
            <RefreshCw /> Try again
          </Button>
        )
      }
    />
  );
}
