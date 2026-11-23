"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("ASCEND runtime error:", error);
  }, [error]);

  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <div className="max-w-md space-y-3 text-center">
        <div className="mx-auto grid size-11 place-items-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          The screen could not be rendered. Your data is stored locally and has not been affected.
        </p>
        {error.message && (
          <p className="rounded-lg bg-secondary px-3 py-2 text-left font-mono text-[11px] text-muted-foreground">
            {error.message}
          </p>
        )}
        <div className="flex justify-center gap-2">
          <Button variant="accent" size="sm" onClick={reset}>
            <RotateCcw className="size-3.5" /> Try again
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            Reload page
          </Button>
        </div>
      </div>
    </div>
  );
}
