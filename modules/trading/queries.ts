import { createClient } from "@/core/supabase/server";
import { priceKey, type AssetClass } from "@/modules/trading/symbols";

export type PriceInfo = { price: number; asOf: string; source: string | null; metricId: string };

/** Latest recorded price for each symbol (from the core history engine). */
export async function getLatestPrices(orgId: string, symbols: string[]): Promise<Map<string, PriceInfo>> {
  const out = new Map<string, PriceInfo>();
  if (symbols.length === 0) return out;
  const supabase = await createClient();
  const { data: metrics, error } = await supabase
    .from("metrics")
    .select("id, key")
    .eq("org_id", orgId)
    .in("key", symbols.map(priceKey));
  if (error) throw error;

  await Promise.all(
    (metrics ?? []).map(async (m) => {
      const { data } = await supabase
        .from("metric_points")
        .select("value, recorded_at, source")
        .eq("metric_id", m.id)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) {
        out.set(m.key.slice("price:".length), {
          price: Number(data.value),
          asOf: data.recorded_at,
          source: data.source,
          metricId: m.id,
        });
      }
    }),
  );
  return out;
}

export type PositionRow = {
  symbol: string;
  assetClass: AssetClass;
  qty: number;
  avgPrice: number;
  price: number | null;
  marketValue: number;
  unrealized: number | null;
  realized: number;
};

export type TradingSnapshot = NonNullable<Awaited<ReturnType<typeof getTradingSnapshot>>>;

/** Everything the dashboard needs, or null when the paper account isn't open yet. */
export async function getTradingSnapshot(orgId: string) {
  const supabase = await createClient();
  const { data: account, error } = await supabase.from("trading_accounts").select("*").eq("org_id", orgId).maybeSingle();
  if (error) throw error;
  if (!account) return null;

  const [risk, positions, watchlist, orders, dayMark] = await Promise.all([
    supabase.from("risk_settings").select("*").eq("org_id", orgId).single(),
    supabase.from("positions").select("*").eq("account_id", account.id).order("symbol"),
    supabase.from("watchlist").select("*").eq("org_id", orgId).order("symbol"),
    supabase.from("orders").select("*").eq("account_id", account.id).order("created_at", { ascending: false }).limit(25),
    supabase.from("account_day_marks").select("day, start_equity").eq("account_id", account.id).order("day", { ascending: false }).limit(1).maybeSingle(),
  ]);
  for (const r of [risk, positions, watchlist, orders, dayMark]) if (r.error) throw r.error;
  const settings = risk.data!;

  const symbols = [...new Set([...(watchlist.data ?? []).map((w) => w.symbol), ...(positions.data ?? []).map((p) => p.symbol)])];
  const prices = await getLatestPrices(orgId, symbols);

  const cash = Number(account.cash);
  const rows: PositionRow[] = (positions.data ?? [])
    .filter((p) => Number(p.qty) > 0)
    .map((p) => {
      const qty = Number(p.qty);
      const avg = Number(p.avg_price);
      const price = prices.get(p.symbol)?.price ?? null;
      return {
        symbol: p.symbol,
        assetClass: p.asset_class,
        qty,
        avgPrice: avg,
        price,
        marketValue: qty * (price ?? avg),
        unrealized: price === null ? null : (price - avg) * qty,
        realized: Number(p.realized_pnl),
      };
    });
  const equity = cash + rows.reduce((sum, r) => sum + r.marketValue, 0);

  // Today's P&L against the equity recorded at the start of the trading day (same rule the database uses).
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: settings.timezone }).format(new Date());
  const startEquity = dayMark.data && dayMark.data.day === today ? Number(dayMark.data.start_equity) : equity;
  const todayPnl = equity - startEquity;

  return {
    account: { ...account, cash, startingCash: Number(account.starting_cash) },
    risk: {
      ...settings,
      max_order_notional: Number(settings.max_order_notional),
      max_daily_loss: Number(settings.max_daily_loss),
    },
    positions: rows,
    watchlist: (watchlist.data ?? []).map((w) => ({ ...w, quote: prices.get(w.symbol) ?? null })),
    orders: (orders.data ?? []).map((o) => ({
      ...o,
      qty: Number(o.qty),
      price: o.price === null ? null : Number(o.price),
      notional: o.notional === null ? null : Number(o.notional),
      realized_pnl: o.realized_pnl === null ? null : Number(o.realized_pnl),
    })),
    equity,
    todayPnl,
    totalPnl: equity - Number(account.starting_cash),
    ordersToday: (orders.data ?? []).filter(
      (o) => o.status === "filled" && new Intl.DateTimeFormat("en-CA", { timeZone: settings.timezone }).format(new Date(o.created_at)) === today,
    ).length,
  };
}

export async function getRiskEvents(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("risk_events")
    .select("id, kind, detail, created_at")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}
