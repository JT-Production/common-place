import { cn } from "@/lib/utils";

const field =
  "w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground/40 focus:ring-4 focus:ring-foreground/5 aria-[invalid=true]:border-destructive disabled:opacity-50";

export function Input({ className, ...p }: React.ComponentProps<"input">) {
  return <input className={cn(field, "h-11", className)} {...p} />;
}
export function Textarea({ className, ...p }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-28 py-3", className)} {...p} />;
}
export function Label({ className, ...p }: React.ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium", className)} {...p} />;
}
export function NativeSelect({ className, ...p }: React.ComponentProps<"select">) {
  return <select className={cn(field, "h-11 appearance-none pr-8", className)} {...p} />;
}
