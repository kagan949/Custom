import type { Metadata } from "next";
import { JournalView } from "@/components/journal/journal-view";

export const metadata: Metadata = {
  title: "Journal",
  description: "A private daily log with mood tracking, reflections and gratitude notes.",
};

export default function JournalPage() {
  return <JournalView />;
}
