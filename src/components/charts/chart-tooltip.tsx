"use client";

import type { TooltipProps } from "recharts";

interface ChartTooltipProps extends TooltipProps<number, string> {
  unitMap?: Record<string, string>;
  labelFormatter?: (label: string) => string;
}

/** Shared, theme-aware tooltip used by every chart in ASCEND. */
export function ChartTooltip({
  active,
  payload,
  label,
  unitMap,
  labelFormatter,
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover/95 px-2.5 py-2 text-[12px] shadow-md backdrop-blur">
      <p className="mb-1 font-medium text-foreground">
        {labelFormatter ? labelFormatter(String(label)) : String(label)}
      </p>
      <div className="space-y-0.5">
        {payload.map((entry) => (
          <div key={`${entry.name}-${entry.dataKey}`} className="flex items-center gap-1.5">
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color ?? entry.stroke }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto pl-2 font-medium tabular-nums text-foreground">
              {typeof entry.value === "number"
                ? entry.value.toLocaleString()
                : String(entry.value ?? "—")}
              {unitMap?.[String(entry.dataKey)] ?? ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
