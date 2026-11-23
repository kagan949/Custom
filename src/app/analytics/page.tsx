import type { Metadata } from "next";
import { AnalyticsView } from "@/components/analytics/analytics-view";

export const metadata: Metadata = {
  title: "Analytics",
  description:
    "Task, learning and reading dynamics, goal progress, time distribution, plan versus actual, heat map and period reports.",
};

export default function AnalyticsPage() {
  return <AnalyticsView />;
}
