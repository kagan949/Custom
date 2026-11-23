"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { PieChart as PieIcon } from "lucide-react";
import { useChartPalette } from "./chart-theme";
import type { CategorySlice } from "@/lib/analytics";
import { formatMinutes, hexToRgba } from "@/lib/utils";

/** Donut + legend of real minutes per category. */
export function CategoryDonut({
  data,
  height = 190,
  showLegend = true,
}: {
  data: CategorySlice[];
  height?: number;
  showLegend?: boolean;
}) {
  const palette = useChartPalette();
  const total = data.reduce((sum, item) => sum + item.minutes, 0);
  const slices = data.filter((item) => item.minutes > 0);
  const colors = slices.map((slice, index) =>
    slice.id === "uncategorized" ? palette.muted : slice.color || palette.series[index % 6],
  );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative mx-auto shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices.length ? slices : [{ id: "empty", name: "No data", minutes: 1, color: palette.grid }]}
              dataKey="minutes"
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {(slices.length ? slices : [{ id: "empty" }]).map((slice, index) => (
                <Cell
                  key={slice.id}
                  fill={slices.length ? colors[index] : palette.grid}
                />
              ))}
            </Pie>
            {slices.length > 0 && (
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[12px] shadow-md">
                      <p className="font-medium">{payload[0]?.name}</p>
                      <p className="text-muted-foreground">
                        {formatMinutes(Number(payload[0]?.value ?? 0))} ·{" "}
                        {total > 0 ? Math.round((Number(payload[0]?.value ?? 0) / total) * 100) : 0}%
                      </p>
                    </div>
                  ) : null
                }
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="numeric text-[19px] font-semibold leading-none">
            {total > 0 ? formatMinutes(total) : "0m"}
          </span>
          <span className="mt-0.5 text-[10.5px] uppercase tracking-wide text-muted-foreground">
            total
          </span>
        </div>
      </div>

      {showLegend && (
        <div className="min-w-0 flex-1 space-y-1.5">
          {slices.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-4 text-[12px] text-muted-foreground">
              <PieIcon className="size-4" /> No tracked time yet.
            </div>
          ) : (
            slices.slice(0, 7).map((slice, index) => (
              <div key={slice.id} className="flex items-center gap-2 text-[12.5px]">
                <span
                  className="size-2.5 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: colors[index] }}
                />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{slice.name}</span>
                <span className="shrink-0 tabular-nums font-medium">{formatMinutes(slice.minutes)}</span>
                <span
                  className="w-9 shrink-0 rounded px-1 text-right text-[10.5px] tabular-nums"
                  style={{
                    backgroundColor: hexToRgba(
                      colors[index].startsWith("#") ? colors[index] : "#94a3b8",
                      0.12,
                    ),
                    color: colors[index].startsWith("#") ? colors[index] : palette.muted,
                  }}
                >
                  {total > 0 ? Math.round((slice.minutes / total) * 100) : 0}%
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
