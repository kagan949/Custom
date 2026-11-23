import type { Metadata } from "next";
import { YearlyView } from "@/components/plan/yearly-view";

export const metadata: Metadata = {
  title: "Yearly plan",
  description: "Month-by-month overview of tasks, tracked time and yearly goals.",
};

export default function YearlyPlanPage() {
  return <YearlyView />;
}
