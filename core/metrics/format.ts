export type SeriesPoint = { t: string; v: number; min: number; max: number };

/** Number formatting shared by charts, tables and alerts. */
export function formatValue(value: number | null | undefined, unit?: string | null) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 0 : abs >= 100 ? 1 : abs >= 1 ? 2 : 4;
  const text = value.toLocaleString("en-US", { maximumFractionDigits: digits });
  if (!unit) return text;
  if (unit === "USD") return `$${text}`;
  if (unit === "%") return `${text}%`;
  return `${text} ${unit}`;
}

/** Percent change from `from` to `to`, or null when it can't be computed. */
export function percentChange(from: number | null | undefined, to: number | null | undefined) {
  if (from === null || from === undefined || to === null || to === undefined || from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

export function formatPercent(pct: number | null) {
  if (pct === null) return "—";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(Math.abs(pct) >= 10 ? 0 : 1)}%`;
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
