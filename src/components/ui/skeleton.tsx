import { cn } from "@/lib/utils";
export function Skeleton({ className, ...p }: React.ComponentProps<"div">) {
  return <div className={cn("animate-pulse rounded-xl bg-secondary", className)} {...p} />;
}
