import type { Enums } from "@/db/database.types";

export type AssetClass = Enums<"asset_class">;
export type OrderSide = Enums<"order_side">;

export const ASSET_CLASSES: { value: AssetClass; label: string; example: string }[] = [
  { value: "crypto", label: "Crypto", example: "BTC" },
  { value: "forex", label: "Forex", example: "EUR" },
  { value: "stock", label: "Stock", example: "AAPL" },
];

/**
 * Turns what the user typed into the stored symbol. Stocks are tickers ("AAPL");
 * crypto and forex are "<BASE>/USD" ("BTC/USD", "EUR/USD"). Everything is priced in US dollars for now.
 */
export function normalizeSymbol(raw: string, assetClass: AssetClass): { symbol: string } | { error: string } {
  const s = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!s) return { error: "Enter a symbol." };

  if (assetClass === "stock") {
    return /^[A-Z][A-Z0-9.]{0,9}$/.test(s) ? { symbol: s } : { error: "Enter a stock ticker like AAPL." };
  }

  const m = s.match(/^([A-Z0-9]{2,10}?)(?:[/\-_]?(USD))?$/);
  if (!m) {
    const quote = s.match(/[/\-_]([A-Z]{3,5})$/)?.[1];
    return {
      error: quote && quote !== "USD"
        ? `Only pairs priced in US dollars are supported for now (…/USD), not …/${quote}.`
        : `Enter a ${assetClass === "crypto" ? "coin like BTC or BTC/USD" : "currency like EUR or EUR/USD"}.`,
    };
  }
  if (m[1] === "USD") return { error: "Enter the currency you want to trade against the dollar, like EUR." };
  return { symbol: `${m[1]}/USD` };
}

export const priceKey = (symbol: string) => `price:${symbol}`;

export function formatMoney(value: number | null | undefined, opts: { signed?: boolean } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const text = Math.abs(value).toLocaleString("en-US", { style: "currency", currency: "USD" });
  if (value < 0) return `−${text}`;
  return opts.signed && value > 0 ? `+${text}` : text;
}

/** Prices: more decimals for small values (forex, small coins). */
export function formatPrice(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const digits = value >= 1000 ? 2 : value >= 1 ? 4 : 6;
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits })}`;
}

export function formatQty(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 8 });
}
