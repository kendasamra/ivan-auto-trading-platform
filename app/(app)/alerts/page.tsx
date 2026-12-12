import type { Metadata } from "next";
import { AlertsView } from "@/core/alerts/views";

export const metadata: Metadata = { title: "Alerts" };

export default function AlertsPage() {
  return <AlertsView />;
}
