import { CandlestickChart } from "lucide-react";
import type { ProductConfig } from "@/core/config";
import { tradingNav } from "@/modules/trading/nav";

export const product: ProductConfig = {
  name: "Ivan Auto Trading Platform",
  logoIcon: CandlestickChart,
  description: "Personal paper trading for crypto, forex and stocks, with price alerts and hard safety limits.",
  homePath: "/dashboard",
  // Personal use: invite-only. The trading migration sets the database to match.
  access: { publicSignup: false },
  nav: tradingNav,
  landing: {
    headline: "Practice your trading with limits you can't talk yourself out of.",
    subhead: "Paper trading on real prices for crypto, forex and stocks, with price alerts, a daily loss limit and an off switch.",
    primaryCta: "Sign in",
    note: "Private workspace. Invite only.",
    features: [
      { title: "Paper trading", body: "Simulated money, real market prices, full order history." },
      { title: "Price alerts", body: "Get notified when a price crosses a level or moves by a percentage." },
      { title: "Safety limits", body: "Max trade size, daily loss limit and max orders per day, enforced by the database." },
      { title: "Off switch", body: "One click stops every new position and every automated order." },
    ],
  },
  authAside: { title: "Trade on paper first.", body: "Every order is checked against your safety limits." },
  onboarding: { orgNameLabel: "Workspace name", orgNamePlaceholder: "My trading" },
};
