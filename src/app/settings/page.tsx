import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Preferences, local storage information, JSON export, ZIP backup, import and data reset.",
};

export default function SettingsPage() {
  return <SettingsView />;
}
