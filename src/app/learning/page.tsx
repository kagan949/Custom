import type { Metadata } from "next";
import { LearningView } from "@/components/learning/learning-view";

export const metadata: Metadata = {
  title: "Learning",
  description:
    "Track any learning direction with goals, sessions, notes, resources and measurable progress.",
};

export default function LearningPage() {
  return <LearningView />;
}
