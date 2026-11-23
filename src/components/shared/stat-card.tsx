"use client";

import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  trend,
  accent = "accent",
  className,
  children,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  trend?: { value: number; label?: string };
  accent?: "accent" | "success" | "warning" | "info" | "destructive";
  className?: string;
  children?: React.ReactNode;
}) {
  const accentClass = {
    accent: "bg-accent-soft text-accent",
    success: "bg-success/12 text-success",
    warning: "bg-warning/14 text-warning",
    info: "bg-info/12 text-info",
    destructive: "bg-destructive/12 text-destructive",
  }[accent];

  const TrendIcon =
    trend === undefined ? Minus : trend.value > 0 ? ArrowUpRight : trend.value < 0 ? ArrowDownRight : Minus;
  const trendTone =
    trend === undefined
      ? "text-muted-foreground"
      : trend.value > 0
        ? "text-success"
        : trend.value < 0
          ? "text-destructive"
          : "text-muted-foreground";

  return (
    <Card className={cn("gap-0 overflow-hidden p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <div className={cn("grid size-8 place-items-center rounded-lg", accentClass)}>
            <Icon className="size-4" strokeWidth={1.9} />
          </div>
        )}
      </div>
      <div className="mt-2 flex items-end gap-2">
        <span className="numeric text-[26px] font-semibold leading-none tracking-tight">{value}</span>
        {trend && (
          <span className={cn("mb-0.5 inline-flex items-center gap-0.5 text-[12px] font-medium", trendTone)}>
            <TrendIcon className="size-3.5" />
            {trend.value > 0 ? "+" : ""}
            {trend.value}%
          </span>
        )}
      </div>
      {hint && <p className="mt-1.5 text-[12px] text-muted-foreground">{hint}</p>}
      {children}
    </Card>
  );
}
