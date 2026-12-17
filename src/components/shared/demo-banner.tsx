import { FlaskConical } from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

export function DemoBanner({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div
      className={cn("flex items-start gap-2 rounded-xl bg-orange-soft px-3 py-2 text-xs text-warning", className)}
      role="note"
    >
      <FlaskConical className="mt-0.5 size-3.5 shrink-0" />
      <span>{children ?? siteConfig.demoNotice}</span>
    </div>
  );
}
