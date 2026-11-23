import type { Metadata } from "next";
import { DailyView } from "@/components/plan/daily-view";

export const metadata: Metadata = {
  title: "Daily tasks",
  description: "Plan and complete the day: priorities, carry-over, sessions and a day score.",
};

export default function DailyTasksPage() {
  return <DailyView />;
}
