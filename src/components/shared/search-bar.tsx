"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useId } from "react";
import { Search, ArrowUpRight } from "lucide-react";
import { useRaiseSuggestions } from "@/features/raises/use-raises";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";

/** Rounded search with live suggestions (job-marketplace reference). */
export function SearchBar({
  defaultValue = "",
  className,
  size = "md",
  placeholder = "Search Raises, creators, places…",
}: {
  defaultValue?: string;
  className?: string;
  size?: "md" | "lg";
  placeholder?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounce(q, 150);
  const suggestions = useRaiseSuggestions(debounced);
  const listId = useId();

  const go = (value: string) => {
    setOpen(false);
    router.push(value.trim() ? `/raises?q=${encodeURIComponent(value.trim())}` : "/raises");
  };

  return (
    <form
      role="search"
      className={cn("relative w-full", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (active >= 0 && suggestions[active]) router.push(`/raises/${suggestions[active].slug}`);
        else go(q);
      }}
    >
      <Search
        className={cn(
          "pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground",
          size === "lg" ? "size-5" : "size-4",
        )}
      />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, suggestions.length - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, -1));
          }
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        aria-label="Search"
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        className={cn(
          "w-full rounded-full border bg-card pr-24 pl-11 transition-shadow outline-none placeholder:text-muted-foreground focus:ring-4 focus:ring-foreground/5",
          size === "lg" ? "h-14 text-[15px]" : "h-11 text-sm",
        )}
      />
      <button
        type="submit"
        className={cn(
          "absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded-full bg-primary px-4 font-medium text-primary-foreground",
          size === "lg" ? "h-11 text-sm" : "h-8 text-xs",
        )}
      >
        Search
      </button>
      {open && suggestions.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border bg-popover p-1.5 shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li key={s.id} role="option" aria-selected={active === i}>
              <button
                type="button"
                onMouseDown={() => router.push(`/raises/${s.slug}`)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm",
                  active === i ? "bg-secondary" : "hover:bg-secondary",
                )}
              >
                <Image width={80} height={80} src={s.creator.avatar} alt="" className="size-7 rounded-full" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{s.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{s.creator.name}</span>
                </span>
                <ArrowUpRight className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
