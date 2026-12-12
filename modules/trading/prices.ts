// Server code only: reads broker keys from the environment.
import type { AssetClass } from "@/modules/trading/symbols";

export type Quote = { price: number; asOf: Date; source: string };

const TIMEOUT_MS = 8000;

async function getJson(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

/** Crypto: Coinbase's public spot price (no key needed). */
async function cryptoQuote(symbol: string): Promise<Quote> {
  const base = symbol.split("/")[0];
  const body = await getJson(`https://api.coinbase.com/v2/prices/${encodeURIComponent(base)}-USD/spot`);
  const price = Number(body?.data?.amount);
  if (!Number.isFinite(price) || price <= 0) throw new Error(`Coinbase has no price for ${symbol}`);
  return { price, asOf: new Date(), source: "coinbase" };
}

/**
 * Forex: the European Central Bank's daily reference rate via Frankfurter (no key needed).
 * It changes once a day, so it is fine for paper practice but not for timing trades.
 * A forex broker feed (e.g. OANDA) replaces this once connected.
 */
async function forexQuote(symbol: string): Promise<Quote> {
  const base = symbol.split("/")[0];
  const body = await getJson(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(base)}&symbols=USD`);
  const price = Number(body?.rates?.USD);
  if (!Number.isFinite(price) || price <= 0) throw new Error(`No reference rate for ${symbol}`);
  return { price, asOf: new Date(), source: "ecb-daily" };
}

/** Stocks: Alpaca's market data (free IEX feed) when ALPACA_API_KEY_ID and ALPACA_API_SECRET_KEY are set. */
async function stockQuote(symbol: string): Promise<Quote> {
  const keyId = process.env.ALPACA_API_KEY_ID;
  const secret = process.env.ALPACA_API_SECRET_KEY;
  if (!keyId || !secret) {
    throw new Error("Stock prices need a market data feed. Add your Alpaca paper keys to .env.local (see README).");
  }
  const body = await getJson(
    `https://data.alpaca.markets/v2/stocks/${encodeURIComponent(symbol)}/trades/latest?feed=iex`,
    { "APCA-API-KEY-ID": keyId, "APCA-API-SECRET-KEY": secret },
  );
  const price = Number(body?.trade?.p);
  if (!Number.isFinite(price) || price <= 0) throw new Error(`Alpaca has no recent trade for ${symbol}`);
  // The trade's own time: outside market hours the price is old, and the stale-price limit blocks orders.
  return { price, asOf: new Date(body.trade.t), source: "alpaca-iex" };
}

export function fetchQuote(symbol: string, assetClass: AssetClass): Promise<Quote> {
  if (assetClass === "crypto") return cryptoQuote(symbol);
  if (assetClass === "forex") return forexQuote(symbol);
  return stockQuote(symbol);
}
