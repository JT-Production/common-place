import Link from "next/link";
import { cn } from "@/lib/utils";

/** Commonplace mark: two overlapping circles — "common ground". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="10" className="fill-foreground" />
      <circle cx="13" cy="16" r="6" className="fill-lime" />
      <circle cx="19.5" cy="16" r="6" fill="none" strokeWidth="2.4" className="stroke-background" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 font-display text-[17px] font-semibold tracking-tight", className)}
      aria-label="Commonplace home"
    >
      <LogoMark />
      <span>commonplace</span>
    </Link>
  );
}
