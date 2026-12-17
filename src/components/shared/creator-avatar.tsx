import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Creator } from "@/types";

export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex text-info", className)} title="Identity verified (simulated)">
      <BadgeCheck className="size-4" aria-hidden="true" />
      <span className="sr-only">Verified</span>
    </span>
  );
}

export function CreatorInline({
  creator,
  size = "sm",
  subtitle,
  link = true,
}: {
  creator: Creator;
  size?: "sm" | "md";
  subtitle?: string;
  link?: boolean;
}) {
  const inner = (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar src={creator.avatar} name={creator.name} className={size === "md" ? "size-11" : "size-7"} />
      <span className="min-w-0">
        <span
          className={cn("flex items-center gap-1 truncate font-medium", size === "md" ? "text-[15px]" : "text-[13px]")}
        >
          <span className="truncate">{creator.name}</span>
          {creator.verified && <VerifiedBadge />}
        </span>
        {subtitle && <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>}
      </span>
    </span>
  );
  return link ? (
    <Link href={`/u/${creator.username}`} className="min-w-0 hover:opacity-80">
      {inner}
    </Link>
  ) : (
    inner
  );
}
