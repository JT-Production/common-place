"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/** Recharts is heavy, so charts are code-split and only load on pages that use them. */
export const FundingAreaChart = dynamic(() => import("./funding-area-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});
