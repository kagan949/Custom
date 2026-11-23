"use client";

import { ChevronLeft, ChevronRight, CalendarDays, ArrowDownToLine, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function PeriodNav({
  label,
  sublabel,
  onPrev,
  onNext,
  onToday,
  todayLabel = "Today",
  className,
  children,
}: {
  label: string;
  sublabel?: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  todayLabel?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div className="flex items-center rounded-lg border border-border bg-card shadow-xs">
        <Button variant="ghost" size="icon-sm" onClick={onPrev} aria-label="Previous period" className="rounded-r-none">
          <ChevronLeft className="size-4" />
        </Button>
        <div className="min-w-[150px] px-2 text-center">
          <p className="truncate text-[13px] font-medium leading-tight">{label}</p>
          {sublabel && <p className="truncate text-[10.5px] text-muted-foreground">{sublabel}</p>}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onNext} aria-label="Next period" className="rounded-l-none">
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <Button variant="outline" size="sm" onClick={onToday} className="gap-1.5">
        <CalendarDays className="size-3.5" /> {todayLabel}
      </Button>
      {children}
    </div>
  );
}

export function ProgressPill({
  value,
  label,
  tone = "accent",
}: {
  value: number;
  label: string;
  tone?: "accent" | "success" | "warning" | "info";
}) {
  const toneClass = {
    accent: "bg-accent-soft text-accent",
    success: "bg-success/12 text-success",
    warning: "bg-warning/14 text-warning",
    info: "bg-info/12 text-info",
  }[tone];

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums", toneClass)}>
      {label} {value}%
    </span>
  );
}

export function PeriodMeta({
  tasks,
  completed,
  minutes,
}: {
  tasks: number;
  completed: number;
  minutes: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="outline">
        {completed}/{tasks} tasks
      </Badge>
      <Badge variant="outline">{minutes} tracked</Badge>
    </div>
  );
}

export { ArrowDownToLine, RotateCcw };
