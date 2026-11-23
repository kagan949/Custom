import type { Metadata } from "next";
import { MonthlyView } from "@/components/plan/monthly-view";

export const metadata: Metadata = {
  title: "Monthly plan",
  description: "Plan the month: tasks, weekly checkpoints, goals and real time distribution.",
};

export default function MonthlyPlanPage() {
  return <MonthlyView />;
}
