import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/db/database.types";
import { fetchQuote } from "@/modules/trading/prices";
import { priceKey } from "@/modules/trading/symbols";

/**
 * Scheduled price refresh, so price alerts fire while the app is closed.
 * Call it on a schedule (e.g. a Vercel cron or any uptime pinger) with
 *   Authorization: Bearer <CRON_SECRET>
 * Needs SUPABASE_SERVICE_ROLE_KEY and CRON_SECRET in the server environment. It only records prices;
 * it never places orders.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !serviceKey) return Response.json({ error: "CRON_SECRET and SUPABASE_SERVICE_ROLE_KEY must be set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, { auth: { persistSession: false } });
  const { data: rows, error } = await supabase.from("watchlist").select("org_id, symbol, asset_class");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  for (const org of new Set((rows ?? []).map((r) => r.org_id))) {
    await supabase.rpc("mark_trading_day", { p_org: org });
  }
  // One fetch per symbol, shared by every workspace watching it.
  const unique = new Map((rows ?? []).map((r) => [r.symbol, r.asset_class]));
  const quotes = new Map<string, Awaited<ReturnType<typeof fetchQuote>>>();
  const failed: string[] = [];
  await Promise.all(
    [...unique].map(async ([symbol, cls]) => {
      try { quotes.set(symbol, await fetchQuote(symbol, cls)); } catch (e) { failed.push(`${symbol}: ${(e as Error).message}`); }
    }),
  );
  let recorded = 0;
  for (const r of rows ?? []) {
    const q = quotes.get(r.symbol);
    if (!q) continue;
    const { error: recErr } = await supabase.rpc("record_metric", {
      p_org: r.org_id, p_key: priceKey(r.symbol), p_label: `${r.symbol} price`, p_value: q.price, p_unit: "USD",
      p_recorded_at: q.asOf.toISOString(), p_source: q.source, p_subject_type: "symbol", p_subject_id: r.symbol,
    });
    if (recErr) failed.push(`${r.symbol}: ${recErr.message}`); else recorded++;
  }
  return Response.json({ recorded, failed });
}
