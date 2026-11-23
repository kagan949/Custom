import type { Metadata } from "next";
import { GoalsView } from "@/components/goals/goals-view";

export const metadata: Metadata = {
  title: "My goals",
  description:
    "Manage yearly, monthly and weekly goals with measurable results, stages, SMART criteria and linked tasks.",
};

export default function GoalsPage() {
  return <GoalsView />;
}
