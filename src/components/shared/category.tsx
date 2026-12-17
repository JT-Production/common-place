import Link from "next/link";
import { Icon } from "./icon";
import { categories } from "@/mocks/categories";
import { cn } from "@/lib/utils";
import type { Category } from "@/types";

export function CategoryChip({ category, active, href }: { category?: Category; active?: boolean; href: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
        active ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
      )}
    >
      {category && <Icon name={category.icon} className="size-3.5" />}
      {category ? category.name : "All"}
    </Link>
  );
}

export function CategoryGrid({ limit }: { limit?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {categories.slice(0, limit).map((c) => (
        <Link
          key={c.id}
          href={`/categories/${c.slug}`}
          className="group flex items-start gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/20"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary transition-colors group-hover:bg-lime group-hover:text-lime-foreground">
            <Icon name={c.icon} className="size-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">{c.name}</span>
            <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{c.description}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
