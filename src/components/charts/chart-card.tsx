"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function ChartCard({
  title,
  description,
  actions,
  children,
  className,
  contentClassName,
  footer,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  footer?: React.ReactNode;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="flex-row items-start justify-between gap-3 pb-2">
        <div className="min-w-0">
          <CardTitle className="text-[14px]">{title}</CardTitle>
          {description && <CardDescription className="mt-1">{description}</CardDescription>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </CardHeader>
      <CardContent className={cn("pt-1", contentClassName)}>{children}</CardContent>
      {footer && <div className="border-t border-border/70 px-5 py-2.5">{footer}</div>}
    </Card>
  );
}

/** Rendered inside a chart card when there is no data yet. */
export function ChartEmpty({
  message = "No activity recorded yet.",
  hint,
  height = 200,
}: {
  message?: string;
  hint?: string;
  height?: number;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border/70 text-center"
      style={{ height }}
    >
      <p className="text-[13px] font-medium text-muted-foreground">{message}</p>
      {hint && <p className="max-w-[260px] text-[11.5px] text-muted-foreground/80">{hint}</p>}
    </div>
  );
}
