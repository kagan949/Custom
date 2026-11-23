"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleCheckBig,
  Compass,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  NotebookPen,
  Settings,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  CalendarRange,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/ui-store";
import { Hint } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./theme-toggle";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  {
    title: "Plan",
    items: [
      { href: "/goals", label: "Goals", icon: Target },
      { href: "/yearly-plan", label: "Yearly plan", icon: CalendarRange },
      { href: "/monthly-plan", label: "Monthly plan", icon: TrendingUp },
      { href: "/weekly-plan", label: "Weekly plan", icon: CalendarRange },
      { href: "/daily-tasks", label: "Daily tasks", icon: ListTodo },
    ],
  },
  {
    title: "Grow",
    items: [
      { href: "/focus", label: "Focus timer", icon: Timer },
      { href: "/reading", label: "Reading", icon: BookOpen },
      { href: "/learning", label: "Learning", icon: GraduationCap },
      { href: "/achievements", label: "Achievements", icon: CircleCheckBig },
      { href: "/journal", label: "Journal", icon: NotebookPen },
    ],
  },
  {
    title: "System",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

function NavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = pathname === item.href;
  const Icon = item.icon;

  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-border/70"
        />
      )}
      <Icon
        className={cn(
          "relative z-10 size-[17px] shrink-0 transition-colors",
          active ? "text-accent" : "text-muted-foreground group-hover:text-foreground",
        )}
        strokeWidth={1.9}
      />
      {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
    </Link>
  );

  if (collapsed) {
    return (
      <Hint label={item.label} side="right">
        <div>{link}</div>
      </Hint>
    );
  }
  return link;
}

export function SidebarNav({
  collapsed,
  onNavigate,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
}) {
  const goals = useUIStore((s) => s.goalsHorizon);
  void goals;

  return (
    <div className="flex h-full flex-col gap-1 overflow-y-auto px-3 py-3">
      <div className={cn("mb-2 flex items-center gap-2 px-1", collapsed && "justify-center")}>
        <div className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground shadow-sm">
          <Compass className="size-[18px]" strokeWidth={2} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold tracking-[-0.02em]">ASCEND</p>
            <p className="truncate text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
              Personal growth
            </p>
          </div>
        )}
      </div>

      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="mb-1.5">
          {!collapsed && (
            <p className="mb-1 px-2.5 pt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-muted-foreground/70">
              {group.title}
            </p>
          )}
          <nav className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
            ))}
          </nav>
        </div>
      ))}

      <div className="mt-auto space-y-1 pt-2">
        <div className={cn("flex items-center gap-1.5", collapsed ? "flex-col" : "justify-between")}>
          <ThemeToggle compact />
          {onToggleCollapse && (
            <Hint label={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
              <Button variant="ghost" size="icon-sm" onClick={onToggleCollapse} aria-label="Toggle sidebar">
                {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
              </Button>
            </Hint>
          )}
        </div>
        {!collapsed && (
          <p className="px-2 text-[10.5px] leading-relaxed text-muted-foreground/70">
            Data lives in this browser only.
          </p>
        )}
      </div>
    </div>
  );
}

export function MobileSidebar() {
  const open = useUIStore((s) => s.sidebarOpen);
  const setOpen = useUIStore((s) => s.setSidebarOpen);

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[280px] border-r border-border bg-sidebar shadow-lg transition-transform duration-300 lg:hidden",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between px-3 pt-3">
          <span className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Sparkles className="size-3.5 text-accent" /> Ascend
          </span>
          <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="size-4" />
          </Button>
        </div>
        <SidebarNav collapsed={false} onNavigate={() => setOpen(false)} />
      </aside>
    </>
  );
}

export function SidebarToggle() {
  const setOpen = useUIStore((s) => s.setSidebarOpen);
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="lg:hidden"
      onClick={() => setOpen(true)}
      aria-label="Open menu"
    >
      <Menu className="size-[18px]" />
    </Button>
  );
}

/** Desktop sidebar wrapper with persisted collapse state. */
export function DesktopSidebar() {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const setCollapsed = useUIStore((s) => s.setSidebarCollapsed);
  const [mounted, setMounted] = useState(false);
  // avoid a width flash before the persisted value hydrates
  useBrowserMounted(() => setMounted(true));

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 border-r border-border bg-sidebar transition-[width] duration-300 lg:block",
        mounted && collapsed ? "w-[76px]" : "w-[248px]",
      )}
    >
      <SidebarNav
        collapsed={mounted && collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
      />
    </aside>
  );
}

import { useEffect } from "react";
function useBrowserMounted(cb: () => void) {
  useEffect(() => {
    cb();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
