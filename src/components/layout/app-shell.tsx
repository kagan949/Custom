"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import { AppBootstrap } from "@/components/shared/seed";
import { AppProviders } from "@/components/shared/app-providers";
import { DesktopSidebar, MobileSidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { QuickAddDialog } from "@/components/forms/quick-add-dialog";
import { CommandPalette } from "./command-palette";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders>
      <TooltipProvider delayDuration={200}>
        <AppBootstrap />
        <div className="flex min-h-dvh bg-background">
          <DesktopSidebar />
          <MobileSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar />
            <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 pb-20 pt-5 sm:px-5 lg:px-7">
              {children}
            </main>
          </div>
        </div>
        <QuickAddDialog />
        <CommandPalette />
      </TooltipProvider>
    </AppProviders>
  );
}
