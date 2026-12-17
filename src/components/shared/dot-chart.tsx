import { cn } from "@/lib/utils";

/**
 * Dotted column chart (Merivo reference). Pure SVG, server-renderable, no JS.
 * Each column is a stack of dots proportional to the value. An accessible
 * text summary is provided via <title>/<desc> and an sr-only table.
 */
export function DotChart({
  data,
  rows = 10,
  className,
  color = "var(--chart-1)",
  highlightLast = 0,
  label,
  formatValue = String,
}: {
  data: { label: string; value: number }[];
  rows?: number;
  className?: string;
  color?: string;
  highlightLast?: number;
  label: string;
  formatValue?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const gap = 10;
  const w = data.length * gap;
  const h = rows * gap;
  return (
    <figure className={cn("relative w-full", className)}>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label}>
        {data.map((d, i) => {
          const filled = Math.round((d.value / max) * rows);
          const hl = highlightLast > 0 && i >= data.length - highlightLast;
          return Array.from({ length: rows }, (_, r) => {
            const on = rows - r <= filled;
            return (
              <circle
                key={`${i}-${r}`}
                cx={i * gap + gap / 2}
                cy={r * gap + gap / 2}
                r={3}
                fill={on ? (hl ? "var(--lime)" : color) : "currentColor"}
                className={on ? "" : "text-foreground/[0.07]"}
              />
            );
          });
        })}
      </svg>
      {/* Wrapped: tables ignore sr-only's 1px width and would cause horizontal overflow. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <th>{d.label}</th>
                <td>{formatValue(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/** Small decorative dot sparkline for metric cards. */
export function DotSpark({
  values,
  className,
  color = "var(--chart-4)",
}: {
  values: number[];
  className?: string;
  color?: string;
}) {
  return (
    <DotChart
      className={cn("w-28", className)}
      rows={6}
      color={color}
      label="Trend"
      data={values.map((v, i) => ({ label: String(i), value: v }))}
    />
  );
}
