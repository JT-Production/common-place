import { ChevronDown } from "lucide-react";
import { faqs } from "@/constants/faq";

/** Native <details> accordion: accessible and zero JS. */
export function FaqList({ limit }: { limit?: number }) {
  const topics = Array.from(new Set(faqs.map((f) => f.topic)));
  return (
    <div className="space-y-8">
      {topics.map((t) => {
        const items = faqs.filter((f) => f.topic === t).slice(0, limit);
        return (
          <section key={t}>
            <h2 className="!mt-0 mb-3 text-sm font-semibold tracking-wider !text-muted-foreground uppercase">{t}</h2>
            <div className="divide-y rounded-2xl border bg-card">
              {items.map((f) => (
                <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground">
                    {f.q}
                    <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-sm">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
