import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/db/database.types";
import type { Broker, OrderRequest, OrderResult } from "@/modules/trading/brokers/types";

/** Simulated broker: fills market orders at the latest recorded price, inside the database. */
export function paperBroker(supabase: SupabaseClient<Database>): Broker {
  return {
    id: "paper",
    name: "Paper trading",
    mode: "paper",
    assetClasses: ["crypto", "forex", "stock"],
    async placeOrder(req: OrderRequest): Promise<OrderResult> {
      const { data, error } = await supabase.rpc("place_paper_order", {
        p_org: req.orgId,
        p_symbol: req.symbol,
        p_side: req.side,
        p_qty: req.qty,
        p_source: req.source,
      });
      if (error) throw new Error(error.message);
      const r = data as { order_id: string; status: "filled" | "rejected"; reason: string | null; price: number | null; notional: number | null };
      return {
        orderId: r.order_id,
        status: r.status,
        reason: r.reason,
        price: r.price === null ? null : Number(r.price),
        notional: r.notional === null ? null : Number(r.notional),
      };
    },
  };
}
