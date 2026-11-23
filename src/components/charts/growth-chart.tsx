"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "./chart-tooltip";
import { useChartPalette } from "./chart-theme";
import type { GrowthPoint } from "@/lib/analytics";

export function GrowthChart({
  data,
  height = 210,
  mode = "score",
}: {
  data: GrowthPoint[];
  height?: number;
  mode?: "score" | "cumulative";
}) {
  const palette = useChartPalette();
  const id = `grad-growth-${mode}`;

  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.series[0]} stopOpacity={0.32} />
              <stop offset="100%" stopColor={palette.series[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: palette.muted, fontSize: 11 }}
            minTickGap={12}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={34}
            tick={{ fill: palette.muted, fontSize: 11 }}
            allowDecimals={false}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: palette.border, strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey="score"
            name={mode === "cumulative" ? "Cumulative growth" : "Growth score"}
            stroke={palette.series[0]}
            strokeWidth={2}
            fill={`url(#${id})`}
            activeDot={{ r: 4, strokeWidth: 2, stroke: palette.card }}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
