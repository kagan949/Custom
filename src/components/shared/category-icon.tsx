"use client";

import {
  BookOpen,
  Brain,
  Briefcase,
  Code,
  Globe,
  GraduationCap,
  Heart,
  Languages,
  Lightbulb,
  Music,
  Palette,
  PenLine,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Zap,
  GraduationCap,
  BookOpen,
  Briefcase,
  Brain,
  Palette,
  Target,
  Code,
  Globe,
  Heart,
  Lightbulb,
  Music,
  PenLine,
  Sparkles,
  TrendingUp,
  Languages,
};

export function resolveIcon(name: string | undefined): LucideIcon {
  if (!name) return Target;
  return ICONS[name] ?? Target;
}

export function CategoryIcon({
  name,
  className,
  strokeWidth = 1.9,
}: {
  name: string | undefined;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = resolveIcon(name);
  return <Icon className={className} strokeWidth={strokeWidth} />;
}
