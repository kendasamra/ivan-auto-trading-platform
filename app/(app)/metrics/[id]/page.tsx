import type { Metadata } from "next";
import { MetricDetailView } from "@/core/metrics/views";

export const metadata: Metadata = { title: "Metric" };

export default function MetricPage(props: PageProps<"/metrics/[id]">) {
  return <MetricDetailView params={props.params} searchParams={props.searchParams} />;
}
