import type { Metadata } from "next";
import { RiskView } from "@/modules/trading/views";

export const metadata: Metadata = { title: "Safety" };

export default function RiskPage() {
  return <RiskView />;
}
