import { Landing } from "@/core/marketing/landing";
import { TradingPreview } from "@/modules/trading/preview";

export default function Home() {
  return <Landing hero={<TradingPreview />} />;
}
