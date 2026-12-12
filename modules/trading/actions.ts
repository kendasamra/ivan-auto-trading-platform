"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/core/supabase/server";
import { requireOrg } from "@/core/auth/session";
import type { FormState } from "@/core/auth/actions";
import { fetchQuote } from "@/modules/trading/prices";
import { paperBroker } from "@/modules/trading/brokers/paper";
import { formatMoney, formatPrice, formatQty, normalizeSymbol, priceKey, type AssetClass } from "@/modules/trading/symbols";

const CLASSES: AssetClass[] = ["crypto", "forex", "stock"];

function refreshAll() {
  revalidatePath("/dashboard");
  revalidatePath("/trade");
  revalidatePath("/risk");
}

async function recordQuote(orgId: string, symbol: string, assetClass: AssetClass) {
  const quote = await fetchQuote(symbol, assetClass);
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_metric", {
    p_org: orgId,
    p_key: priceKey(symbol),
    p_label: `${symbol} price`,
    p_value: quote.price,
    p_unit: "USD",
    p_recorded_at: quote.asOf.toISOString(),
    p_source: quote.source,
    p_subject_type: "symbol",
    p_subject_id: symbol,
  });
  if (error) throw new Error(error.message);
  return quote;
}

export async function openPaperAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  const cash = Number(formData.get("starting_cash"));
  if (!Number.isFinite(cash) || cash <= 0) return { error: "Enter the starting cash in dollars." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("open_paper_account", { p_org: org.id, p_starting_cash: cash });
  if (error) return { error: error.message };
  refreshAll();
  return { message: "Paper account opened. Add symbols to your watchlist to start." };
}

export async function addToWatchlist(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  const assetClass = String(formData.get("asset_class") ?? "") as AssetClass;
  if (!CLASSES.includes(assetClass)) return { error: "Choose crypto, forex or stock." };
  const parsed = normalizeSymbol(String(formData.get("symbol") ?? ""), assetClass);
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.from("watchlist").insert({ org_id: org.id, symbol: parsed.symbol, asset_class: assetClass });
  if (error) {
    return { error: error.code === "23505" ? `${parsed.symbol} is already on your watchlist.` : error.message };
  }
  try {
    const q = await recordQuote(org.id, parsed.symbol, assetClass);
    refreshAll();
    return { message: `Added ${parsed.symbol} at ${formatPrice(q.price)}.` };
  } catch (e) {
    refreshAll();
    return { error: `Added ${parsed.symbol}, but couldn't get its price: ${(e as Error).message}` };
  }
}

export async function removeFromWatchlist(formData: FormData) {
  const { org } = await requireOrg();
  const symbol = String(formData.get("symbol") ?? "");
  const supabase = await createClient();
  const { data: pos } = await supabase.from("positions").select("qty").eq("org_id", org.id).eq("symbol", symbol).maybeSingle();
  if (pos && Number(pos.qty) > 0) return; // keep symbols you hold, so their prices stay current
  await supabase.from("watchlist").delete().eq("org_id", org.id).eq("symbol", symbol);
  refreshAll();
}

/** Fetches a fresh price for every watchlist symbol. Price alerts are checked as each one is recorded. */
export async function refreshPrices(): Promise<FormState> {
  const { org } = await requireOrg();
  const supabase = await createClient();
  await supabase.rpc("mark_trading_day", { p_org: org.id }); // today's starting equity, before prices move it
  const { data: list, error } = await supabase.from("watchlist").select("symbol, asset_class").eq("org_id", org.id);
  if (error) return { error: error.message };
  if (!list?.length) return { error: "Your watchlist is empty." };

  const results = await Promise.allSettled(list.map((w) => recordQuote(org.id, w.symbol, w.asset_class)));
  refreshAll();
  const failed = results.flatMap((r, i) => (r.status === "rejected" ? [`${list[i].symbol}: ${(r.reason as Error).message}`] : []));
  if (failed.length === list.length) return { error: `No prices updated. ${failed.join(" · ")}` };
  if (failed.length) return { error: `Updated ${list.length - failed.length} of ${list.length}. ${failed.join(" · ")}` };
  return { message: `Updated ${list.length} price${list.length === 1 ? "" : "s"}.` };
}

export async function placeOrder(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  const symbol = String(formData.get("symbol") ?? "");
  const side = String(formData.get("side") ?? "");
  const qty = Number(formData.get("qty"));
  if (!symbol) return { error: "Choose a symbol." };
  if (side !== "buy" && side !== "sell") return { error: "Choose buy or sell." };
  if (!Number.isFinite(qty) || qty <= 0) return { error: "Enter a quantity above zero." };

  const supabase = await createClient();
  const { data: item } = await supabase.from("watchlist").select("asset_class").eq("org_id", org.id).eq("symbol", symbol).maybeSingle();
  if (item) {
    // Fill at a fresh price when the feed answers; otherwise the database decides whether the last one is recent enough.
    await recordQuote(org.id, symbol, item.asset_class).catch(() => null);
  }

  try {
    const r = await paperBroker(supabase).placeOrder({ orgId: org.id, symbol, side, qty, source: "manual" });
    refreshAll();
    if (r.status === "rejected") return { error: `Order rejected. ${r.reason}` };
    return { message: `${side === "buy" ? "Bought" : "Sold"} ${formatQty(qty)} ${symbol} at ${formatPrice(r.price)} (${formatMoney(r.notional)}).` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updateRiskLimits(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  const maxOrder = Number(formData.get("max_order_notional"));
  const maxLoss = Number(formData.get("max_daily_loss"));
  const maxOrders = Number(formData.get("max_orders_per_day"));
  const maxAge = Number(formData.get("max_quote_age_seconds"));
  const timezone = String(formData.get("timezone") ?? "").trim();
  if (!(maxOrder > 0)) return { error: "Max trade size must be more than $0." };
  if (!(maxLoss > 0)) return { error: "Daily loss limit must be more than $0." };
  if (!Number.isInteger(maxOrders) || maxOrders < 1) return { error: "Max orders per day must be a whole number, at least 1." };
  if (!Number.isInteger(maxAge) || maxAge < 10) return { error: "Price age limit must be at least 10 seconds." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_risk_settings", {
    p_org: org.id,
    p_max_order_notional: maxOrder,
    p_max_daily_loss: maxLoss,
    p_max_orders_per_day: maxOrders,
    p_max_quote_age_seconds: maxAge,
    p_timezone: timezone,
  });
  if (error) return { error: error.message };
  refreshAll();
  return { message: "Safety limits saved. They apply to the next order." };
}

export async function setTradingEnabled(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  const enabled = formData.get("enabled") === "true";
  const reason = String(formData.get("reason") ?? "").trim();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_trading_enabled", { p_org: org.id, p_enabled: enabled, p_reason: reason || undefined });
  if (error) return { error: error.message };
  refreshAll();
  return { message: enabled ? "Trading is back on." : "Trading is off. Only manual sells to close positions are allowed." };
}

export async function resetPaperAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  if (String(formData.get("confirm") ?? "").trim() !== "RESET") return { error: "Type RESET to confirm." };
  const cash = Number(formData.get("starting_cash"));
  if (!Number.isFinite(cash) || cash <= 0) return { error: "Enter the new starting cash." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_paper_account", { p_org: org.id, p_starting_cash: cash });
  if (error) return { error: error.message };
  refreshAll();
  return { message: `Paper account reset to ${formatMoney(cash)}. Order history is kept.` };
}
