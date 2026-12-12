import type { Metadata } from "next";
import { TradeView } from "@/modules/trading/views";

export const metadata: Metadata = { title: "Trade" };

export default function TradePage() {
  return <TradeView />;
}
