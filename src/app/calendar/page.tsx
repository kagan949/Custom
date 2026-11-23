import type { Metadata } from "next";
import { CalendarView } from "@/components/calendar/calendar-view";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Month and week calendar of tasks, sessions and daily activity intensity.",
};

export default function CalendarPage() {
  return <CalendarView />;
}
