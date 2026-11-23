import type { Metadata } from "next";
import { WeeklyView } from "@/components/plan/weekly-view";

export const metadata: Metadata = {
  title: "Weekly plan",
  description: "Plan the week day by day, with weekly goals and planned versus actual effort.",
};

export default function WeeklyPlanPage() {
  return <WeeklyView />;
}
