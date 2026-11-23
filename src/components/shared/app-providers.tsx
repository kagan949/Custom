"use client";

import { Toaster } from "sonner";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        theme="system"
        position="bottom-right"
        toastOptions={{
          classNames: {
            toast:
              "!rounded-xl !border-border !bg-popover !text-popover-foreground !shadow-lg !text-[13px]",
            description: "!text-muted-foreground",
            actionButton: "!bg-accent !text-accent-foreground",
            cancelButton: "!bg-secondary !text-secondary-foreground",
          },
        }}
      />
    </>
  );
}
