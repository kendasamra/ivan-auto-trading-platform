import type { Metadata } from "next";
import { MetricsListView } from "@/core/metrics/views";

export const metadata: Metadata = { title: "Metrics" };

export default function MetricsPage() {
  return <MetricsListView />;
}
