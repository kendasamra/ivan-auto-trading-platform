import { ArrowLeftRight, BellRing, LayoutDashboard, LineChart, ShieldCheck } from "lucide-react";
import type { NavItem } from "@/core/config";

export const tradingNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trade", label: "Trade", icon: ArrowLeftRight },
  { href: "/alerts", label: "Price alerts", icon: BellRing },
  { href: "/metrics", label: "Price history", icon: LineChart },
  { href: "/risk", label: "Safety", icon: ShieldCheck },
];
