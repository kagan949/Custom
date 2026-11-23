import type { Metadata } from "next";
import { FocusView } from "@/components/focus/focus-view";

export const metadata: Metadata = {
  title: "Focus timer",
  description:
    "Pomodoro 25/5, 50/10, 90/15, reading, learning, custom timers and a stopwatch — every session is logged.",
};

export default function FocusPage() {
  return <FocusView />;
}
