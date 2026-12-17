import * as A from "@radix-ui/react-avatar";
import { cn } from "@/lib/utils";

export function Avatar({ src, name, className }: { src?: string; name: string; className?: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("");
  return (
    <A.Root className={cn("relative inline-flex size-9 shrink-0 overflow-hidden rounded-full bg-secondary", className)}>
      {src && <A.Image src={src} alt={name} className="size-full object-cover" />}
      <A.Fallback className="flex size-full items-center justify-center text-xs font-semibold text-muted-foreground">
        {initials}
      </A.Fallback>
    </A.Root>
  );
}
