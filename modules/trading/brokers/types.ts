import type { AssetClass, OrderSide } from "@/modules/trading/symbols";

export type OrderRequest = {
  orgId: string;
  symbol: string;
  side: OrderSide;
  qty: number;
  /** "strategy" for automated orders: these are blocked outright when trading is switched off. */
  source: "manual" | "strategy";
};

export type OrderResult = {
  orderId: string;
  status: "filled" | "rejected";
  reason: string | null;
  price: number | null;
  notional: number | null;
};

/**
 * One place orders can go. The paper broker is the only one built. A live broker adapter must not be
 * added without a database risk gate in front of it (the same checks as place_paper_order), so that
 * the safety limits and the off switch still apply to real money.
 */
export interface Broker {
  id: string;
  name: string;
  mode: "paper" | "live";
  assetClasses: AssetClass[];
  placeOrder(req: OrderRequest): Promise<OrderResult>;
}
