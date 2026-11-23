import type { Metadata } from "next";
import { ReadingView } from "@/components/reading/reading-view";

export const metadata: Metadata = {
  title: "Reading",
  description:
    "Track books, page progress, reading sessions and page-level notes in one personal library.",
};

export default function ReadingPage() {
  return <ReadingView />;
}
