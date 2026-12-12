import { cn } from "@/core/lib/utils";

/** Landing/sign-in preview: a paper account with its safety limits. Illustrative figures only. */
const ROWS = [
  { symbol: "BTC/USD", value: "$4,812.40", pnl: "+$212.40", up: true },
  { symbol: "EUR/USD", value: "$2,170.88", pnl: "−$14.12", up: false },
  { symbol: "AAPL", value: "$1,905.60", pnl: "+$41.10", up: true },
];

export function TradingPreview({ className }: { className?: string }) {
  return (
    <figure className={cn("overflow-hidden rounded-xl border bg-card shadow-[0_24px_48px_-24px_rgb(19_29_38/0.28)]", className)}>
      <figcaption className="sr-only">Example of a paper trading account with positions and safety limits</figcaption>
      <div className="flex items-center justify-between border-b px-5 py-4">
        <div>
          <p className="font-medium">Paper account</p>
          <p className="font-mono text-sm text-muted-foreground tabular-nums">Equity $10,239.38</p>
        </div>
        <span className="rounded border border-dashed px-1.5 py-0.5 text-[11px] text-muted-foreground">Example</span>
      </div>
      <ul className="divide-y">
        {ROWS.map((r) => (
          <li key={r.symbol} className="flex items-center gap-3 px-5 py-3 text-sm">
            <span className="font-medium">{r.symbol}</span>
            <span className="ml-auto font-mono tabular-nums">{r.value}</span>
            <span className={cn("w-20 text-right font-mono tabular-nums", r.up ? "text-up" : "text-down")}>{r.pnl}</span>
          </li>
        ))}
      </ul>
      <div className="grid gap-1.5 border-t px-5 py-3">
        <div className="flex justify-between text-xs text-muted-foreground"><span>Daily loss limit</span><span>$61 of $500 used</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-[12%] rounded-full bg-up" /></div>
      </div>
    </figure>
  );
}
