"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { formatDate, formatMoney } from "@/lib/formatters";
import type { CurrencyCode } from "@/types";

/** Cumulative funding vs target. Loaded lazily (see analytics-charts.tsx). */
export default function FundingAreaChart({
  data,
  goal,
  currency,
}: {
  data: { date: string; cumulative: number }[];
  goal: number;
  currency: CurrencyCode;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 10, bottom: 0 }}>
          <defs>
            <linearGradient id="fund" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis
            dataKey="date"
            tickFormatter={(d) => formatDate(d, "d MMM")}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            minTickGap={32}
          />
          <YAxis
            tickFormatter={(n) => formatMoney(n, currency, { compact: true })}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            width={56}
            domain={[0, Math.max(goal, ...data.map((d) => d.cumulative)) * 1.05]}
          />
          <ReferenceLine
            y={goal}
            stroke="var(--foreground)"
            strokeDasharray="4 4"
            strokeOpacity={0.4}
            label={{ value: "Target", position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              fontSize: 12,
            }}
            labelFormatter={(d) => formatDate(String(d))}
            formatter={(v) => [formatMoney(Number(v), currency), "Raised"]}
          />
          <Area type="monotone" dataKey="cumulative" stroke="var(--chart-1)" strokeWidth={2} fill="url(#fund)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
