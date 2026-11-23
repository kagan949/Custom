"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { useChartPalette } from "./chart-theme";
import { Hint } from "@/components/ui/tooltip";
import { parseKey } from "@/lib/dates";
import type { HeatCell } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { formatMinutes } from "@/lib/utils";

const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];

/**
 * Calendar heat map of real activity (completed tasks + tracked minutes).
 * Lays out weeks as columns, Monday-first.
 */
export function ActivityHeatmap({
  cells,
  cellSize = 12,
  showMonthLabels = true,
  className,
}: {
  cells: HeatCell[];
  cellSize?: number;
  showMonthLabels?: boolean;
  className?: string;
}) {
  const palette = useChartPalette();

  const columns = useMemo(() => {
    if (cells.length === 0) return [] as HeatCell[][];
    const weeks: HeatCell[][] = [];
    let current: HeatCell[] = [];
    cells.forEach((cell, index) => {
      const weekday = (parseKey(cell.date).getDay() + 6) % 7; // Monday = 0
      if (index === 0 && weekday > 0) {
        for (let i = 0; i < weekday; i++) current.push({ ...cell, date: "", level: 0, count: -1, minutes: -1 });
      }
      current.push(cell);
      if (weekday === 6) {
        weeks.push(current);
        current = [];
      }
    });
    if (current.length) {
      while (current.length < 7) current.push({ ...current[current.length - 1], date: "", level: 0, count: -1, minutes: -1 });
      weeks.push(current);
    }
    return weeks;
  }, [cells]);

  const monthLabels = useMemo(() => {
    const labels: { index: number; label: string }[] = [];
    columns.forEach((week, index) => {
      const first = week.find((cell) => cell.date);
      if (!first) return;
      const date = parseKey(first.date);
      const label = format(date, "MMM");
      if (labels.length === 0 || labels[labels.length - 1].label !== label) {
        if (date.getDate() <= 7) labels.push({ index, label });
      }
    });
    return labels;
  }, [columns]);

  const shades = [
    palette.grid,
    `${palette.accent}33`,
    `${palette.accent}66`,
    `${palette.accent}aa`,
    palette.accent,
  ];

  return (
    <div className={cn("w-full overflow-x-auto no-scrollbar", className)}>
      <div className="inline-flex gap-1.5">
        <div className="flex flex-col gap-[3px] pt-[14px]">
          {WEEKDAY_LABELS.map((label, index) => (
            <span
              key={index}
              className="text-[9px] leading-none text-muted-foreground"
              style={{ height: cellSize, lineHeight: `${cellSize}px` }}
            >
              {label}
            </span>
          ))}
        </div>
        <div>
          {showMonthLabels && (
            <div className="relative mb-1 h-3">
              {monthLabels.map((month) => (
                <span
                  key={`${month.index}-${month.label}`}
                  className="absolute text-[9.5px] leading-none text-muted-foreground"
                  style={{ left: month.index * (cellSize + 3) }}
                >
                  {month.label}
                </span>
              ))}
            </div>
          )}
          <div className="flex gap-[3px]">
            {columns.map((week, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-[3px]">
                {week.map((cell, dayIndex) => {
                  const isEmpty = !cell.date;
                  const cellNode = (
                    <div
                      key={`${weekIndex}-${dayIndex}`}
                      className={cn(
                        "rounded-[3px] transition-colors",
                        !isEmpty && "cursor-pointer hover:ring-1 hover:ring-foreground/25",
                      )}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        backgroundColor: isEmpty ? "transparent" : shades[cell.level],
                      }}
                    />
                  );
                  if (isEmpty) return cellNode;
                  return (
                    <Hint
                      key={`${weekIndex}-${dayIndex}`}
                      label={
                        <span>
                          <span className="font-medium">{format(parseKey(cell.date), "EEE, MMM d yyyy")}</span>
                          <br />
                          {cell.count} task{cell.count === 1 ? "" : "s"} ·{" "}
                          {formatMinutes(cell.minutes)}
                        </span>
                      }
                    >
                      <div>{cellNode}</div>
                    </Hint>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
        <span>Less</span>
        {shades.map((shade, index) => (
          <span
            key={index}
            className="rounded-[3px]"
            style={{ width: 10, height: 10, backgroundColor: shade }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
