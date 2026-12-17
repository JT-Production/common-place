import type { Raise } from "@/types";

export type RaiseSort = "trending" | "newest" | "most-funded" | "ending-soon" | "close-to-goal";
export type RaiseQuery = {
  q?: string;
  category?: string;
  sort?: RaiseSort;
  status?: "active" | "completed" | "all";
  page?: number;
  pageSize?: number;
};
export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number; pageCount: number };
export type RaiseWithCreator = Raise & { creator: import("@/types").Creator };
