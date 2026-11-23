"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "./chart-tooltip";
import { useChartPalette } from "./chart-theme";
import type { Goal } from "@/lib/types";

export function GoalProgressChart({
  goals,
  progressOf,
  height = 240,
}: {
  goals: Goal[];
  progressOf: (goal: Goal) => number;
  height?: number;
}) {
  const palette = useChartPalette();
  const data = goals
    .slice(0, 8)
    .map((goal) => ({
      name: goal.title.length > 22 ? `${goal.title.slice(0, 21)}…` : goal.title,
      progress: progressOf(goal),
      full: goal.title,
    }))
    .sort((a, b) => b.progress - a.progress);

  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: palette.muted, fontSize: 11 }}
            unit="%"
          />
          <YAxis
            type="category"
            dataKey="name"
            width={128}
            tickLine={false}
            axisLine={false}
            tick={{ fill: palette.muted, fontSize: 11 }}
          />
          <Tooltip
            content={<ChartTooltip unitMap={{ progress: "%" }} />}
            cursor={{ fill: palette.grid, opacity: 0.3 }}
          />
          <Bar dataKey="progress" name="Progress" radius={[0, 5, 5, 0]} maxBarSize={16}>
            {data.map((entry, index) => (
              <Cell
                key={entry.full}
                fill={
                  entry.progress >= 100
                    ? palette.success
                    : entry.progress >= 50
                      ? palette.series[0]
                      : palette.series[index % 6]
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
