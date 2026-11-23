import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Your daily command center: today's tasks, main goals, weekly, monthly and yearly progress, learning and reading time.",
};

export default function DashboardPage() {
  return <DashboardView />;
}
