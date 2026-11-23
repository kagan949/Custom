"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "./chart-tooltip";
import { useChartPalette } from "./chart-theme";
import type { DayPoint, PlanVsActualPoint } from "@/lib/analytics";

/** Completed vs planned tasks over time. */
export function TasksTrendChart({
  data,
  height = 220,
  variant = "area",
}: {
  data: DayPoint[];
  height?: number;
  variant?: "area" | "bar";
}) {
  const palette = useChartPalette();

  if (variant === "bar") {
    return (
      <div style={{ height }} className="-ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: palette.muted, fontSize: 11 }} minTickGap={10} />
            <YAxis tickLine={false} axisLine={false} width={30} allowDecimals={false} tick={{ fill: palette.muted, fontSize: 11 }} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: palette.grid, opacity: 0.4 }} />
            <Bar dataKey="planned" name="Planned" fill={palette.series[4]} radius={[4, 4, 0, 0]} maxBarSize={22} fillOpacity={0.45} />
            <Bar dataKey="completed" name="Completed" fill={palette.series[0]} radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="grad-completed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.series[0]} stopOpacity={0.3} />
              <stop offset="100%" stopColor={palette.series[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: palette.muted, fontSize: 11 }} minTickGap={10} />
          <YAxis tickLine={false} axisLine={false} width={30} allowDecimals={false} tick={{ fill: palette.muted, fontSize: 11 }} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: palette.border }} />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke={palette.series[0]}
            strokeWidth={2}
            fill="url(#grad-completed)"
            dot={false}
            activeDot={{ r: 4, stroke: palette.card, strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="planned"
            name="Planned"
            stroke={palette.series[4]}
            strokeWidth={1.6}
            strokeDasharray="4 4"
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Minutes of focus / learning / reading over time. */
export function MinutesTrendChart({
  data,
  height = 220,
  showReading = true,
}: {
  data: DayPoint[];
  height?: number;
  showReading?: boolean;
}) {
  const palette = useChartPalette();
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="grad-learning" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.series[1]} stopOpacity={0.3} />
              <stop offset="100%" stopColor={palette.series[1]} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="grad-reading" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.series[2]} stopOpacity={0.3} />
              <stop offset="100%" stopColor={palette.series[2]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: palette.muted, fontSize: 11 }} minTickGap={10} />
          <YAxis tickLine={false} axisLine={false} width={34} allowDecimals={false} tick={{ fill: palette.muted, fontSize: 11 }} />
          <Tooltip content={<ChartTooltip unitMap={{ learningMinutes: " min", readingMinutes: " min", focusMinutes: " min" }} />} cursor={{ stroke: palette.border }} />
          <Area type="monotone" dataKey="learningMinutes" name="Learning" stroke={palette.series[1]} strokeWidth={2} fill="url(#grad-learning)" dot={false} />
          {showReading && (
            <Area type="monotone" dataKey="readingMinutes" name="Reading" stroke={palette.series[2]} strokeWidth={2} fill="url(#grad-reading)" dot={false} />
          )}
          <Line type="monotone" dataKey="focusMinutes" name="Focus" stroke={palette.series[4]} strokeWidth={1.8} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Plan vs. actual (minutes and tasks). */
export function PlanVsActualChart({
  data,
  height = 240,
}: {
  data: PlanVsActualPoint[];
  height?: number;
}) {
  const palette = useChartPalette();
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={3}>
          <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: palette.muted, fontSize: 11 }} />
          <YAxis tickLine={false} axisLine={false} width={34} tick={{ fill: palette.muted, fontSize: 11 }} />
          <Tooltip
            content={<ChartTooltip unitMap={{ plannedMinutes: " min", actualMinutes: " min" }} />}
            cursor={{ fill: palette.grid, opacity: 0.35 }}
          />
          <Bar dataKey="plannedMinutes" name="Planned minutes" fill={palette.series[4]} fillOpacity={0.45} radius={[4, 4, 0, 0]} maxBarSize={20} />
          <Bar dataKey="actualMinutes" name="Actual minutes" fill={palette.series[1]} radius={[4, 4, 0, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({
  data,
  dataKey = "completed",
  color,
  height = 44,
}: {
  data: DayPoint[];
  dataKey?: keyof DayPoint;
  color?: string;
  height?: number;
}) {
  const palette = useChartPalette();
  return (
    <div style={{ height }} className="-mx-1">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
          <Line
            type="monotone"
            dataKey={dataKey as string}
            stroke={color ?? palette.series[0]}
            strokeWidth={1.8}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
