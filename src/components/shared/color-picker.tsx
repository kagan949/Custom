"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORY_COLORS } from "@/lib/db";
import { CategoryIcon } from "./category-icon";
import { CATEGORY_ICONS } from "@/lib/db";

export function ColorPicker({
  value,
  onChange,
  colors = CATEGORY_COLORS,
}: {
  value: string;
  onChange: (color: string) => void;
  colors?: string[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          aria-label={`Color ${color}`}
          className={cn(
            "grid size-7 place-items-center rounded-full ring-offset-2 ring-offset-card transition-all",
            value === color ? "ring-2 ring-foreground/60" : "hover:scale-110",
          )}
          style={{ backgroundColor: color }}
        >
          {value === color && <Check className="size-3.5 text-white" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}

export function IconPicker({
  value,
  onChange,
  color,
}: {
  value: string;
  onChange: (icon: string) => void;
  color?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CATEGORY_ICONS.map((icon) => (
        <button
          key={icon}
          type="button"
          onClick={() => onChange(icon)}
          aria-label={icon}
          className={cn(
            "grid size-8 place-items-center rounded-lg border transition-all",
            value === icon
              ? "border-transparent text-white shadow-xs"
              : "border-border text-muted-foreground hover:bg-secondary",
          )}
          style={value === icon ? { backgroundColor: color ?? "#7C5CFC" } : undefined}
        >
          <CategoryIcon name={icon} className="size-4" />
        </button>
      ))}
    </div>
  );
}
