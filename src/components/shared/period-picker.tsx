"use client";

import { useMemo } from "react";
import { addDays, eachWeekOfInterval, format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WEEK_OPTS, weekKey, yearRange, yearKey, parseKey, weekRange } from "@/lib/dates";
import type { GoalHorizon } from "@/lib/types";

/** Year options covering real usage (5 years back, 5 ahead). */
export function useYearOptions(): string[] {
  return useMemo(() => {
    const base = Number(yearKey());
    return Array.from({ length: 11 }, (_, i) => String(base - 5 + i));
  }, []);
}

export function YearSelect({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const years = useYearOptions();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {years.map((year) => (
          <SelectItem key={year} value={year}>
            {year}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function useWeekOptions(year: string) {
  return useMemo(() => {
    const { start, end } = yearRange(year);
    const weeks = eachWeekOfInterval({ start, end }, WEEK_OPTS);
    return weeks.map((weekStart) => {
      const key = weekKey(weekStart);
      const range = weekRange(key);
      return {
        key,
        label: `W${Number(key.split("-W")[1])} · ${format(range.start, "MMM d")} – ${format(
          range.end,
          "MMM d",
        )}`,
      };
    });
  }, [year]);
}

export function WeekSelect({
  value,
  onChange,
  year,
}: {
  value: string;
  onChange: (value: string) => void;
  year?: string;
}) {
  const activeYear = year ?? (value ? value.split("-")[0] : yearKey());
  const weeks = useWeekOptions(activeYear);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder="Select week" />
      </SelectTrigger>
      <SelectContent>
        {weeks.map((week) => (
          <SelectItem key={week.key} value={week.key}>
            {week.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Renders the right control for a goal horizon. */
export function PeriodInput({
  horizon,
  value,
  onChange,
}: {
  horizon: GoalHorizon;
  value: string;
  onChange: (value: string) => void;
}) {
  if (horizon === "yearly") {
    return <YearSelect value={value.slice(0, 4)} onChange={onChange} />;
  }
  if (horizon === "monthly") {
    return (
      <input
        type="month"
        value={value.slice(0, 7)}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25"
      />
    );
  }
  return <WeekSelect value={value} onChange={onChange} />;
}

export function nextWeekKey(key: string): string {
  return weekKey(addDays(parseKey(`${key.split("-")[0]}-01-04`), 7));
}
