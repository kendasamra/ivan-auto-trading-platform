import type { Metadata } from "next";
import { SettingsView } from "@/core/orgs/settings-view";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsView />;
}
