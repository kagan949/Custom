import type { Metadata } from "next";
import { AchievementsView } from "@/components/achievements/achievements-view";

export const metadata: Metadata = {
  title: "Achievements",
  description: "Personal milestones and automatic badges unlocked by real tracked activity.",
};

export default function AchievementsPage() {
  return <AchievementsView />;
}
