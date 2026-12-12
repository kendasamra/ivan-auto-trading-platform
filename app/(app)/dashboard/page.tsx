import type { Metadata } from "next";
import { DashboardView } from "@/modules/trading/views";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <DashboardView />;
}
