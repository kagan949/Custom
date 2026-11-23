import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <div className="max-w-sm space-y-3 text-center">
        <div className="mx-auto grid size-11 place-items-center rounded-full bg-accent-soft text-accent">
          <Compass className="size-5" />
        </div>
        <h1 className="text-lg font-semibold">Page not found</h1>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          This route does not exist in ASCEND. Head back to the dashboard to continue planning.
        </p>
        <Button variant="accent" size="sm" asChild>
          <Link href="/">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
