"use client";

import { useActionState, useMemo, useState } from "react";
import { Power, RefreshCw } from "lucide-react";
import { Input } from "@/core/ui/input";
import { Label } from "@/core/ui/label";
import { Button } from "@/core/ui/button";
import { SubmitButton } from "@/core/components/submit-button";
import { FormMessage } from "@/core/components/form-message";
import { cn } from "@/core/lib/utils";
import {
  addToWatchlist,
  openPaperAccount,
  placeOrder,
  refreshPrices,
  resetPaperAccount,
  setTradingEnabled,
  updateRiskLimits,
} from "@/modules/trading/actions";
import { ASSET_CLASSES, formatMoney, formatPrice, type AssetClass } from "@/modules/trading/symbols";

const SELECT =
  "h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function OpenAccountForm() {
  const [state, action] = useActionState(openPaperAccount, undefined);
  return (
    <form action={action} className="grid max-w-sm gap-3">
      <div className="grid gap-2">
        <Label htmlFor="starting-cash">Starting cash (USD)</Label>
        <Input id="starting-cash" name="starting_cash" type="number" min={1} step="any" defaultValue={10000} required />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="justify-self-start">Open paper account</SubmitButton>
    </form>
  );
}

export function AddSymbolForm() {
  const [state, action] = useActionState(addToWatchlist, undefined);
  const [cls, setCls] = useState<AssetClass>("crypto");
  const example = ASSET_CLASSES.find((c) => c.value === cls)?.example;
  return (
    <form action={action} className="grid gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1.5">
          <Label htmlFor="wl-class" className="text-xs">Market</Label>
          <select id="wl-class" name="asset_class" className={cn(SELECT, "w-28")} value={cls} onChange={(e) => setCls(e.target.value as AssetClass)}>
            {ASSET_CLASSES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="wl-symbol" className="text-xs">Symbol</Label>
          <Input id="wl-symbol" name="symbol" placeholder={example} required maxLength={15} className="min-w-28 uppercase" />
        </div>
        <SubmitButton variant="outline">Add</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function RefreshPricesButton() {
  const [state, action] = useActionState(refreshPrices, undefined);
  return (
    <form action={action} className="grid justify-items-end gap-2">
      <SubmitButton variant="outline" size="sm">
        <RefreshCw /> Refresh prices
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

type TicketSymbol = { symbol: string; price: number | null; held: number };

export function TradeTicket({
  symbols,
  maxOrder,
  cash,
  tradingEnabled,
}: {
  symbols: TicketSymbol[];
  maxOrder: number;
  cash: number;
  tradingEnabled: boolean;
}) {
  const [state, action] = useActionState(placeOrder, undefined);
  const [symbol, setSymbol] = useState(symbols[0]?.symbol ?? "");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [qty, setQty] = useState("");
  const current = symbols.find((s) => s.symbol === symbol);
  const estimate = useMemo(() => {
    const q = Number(qty);
    return current?.price && q > 0 ? current.price * q : null;
  }, [qty, current]);
  const overMax = side === "buy" && estimate !== null && estimate > maxOrder;
  const blocked = side === "buy" && !tradingEnabled;

  if (symbols.length === 0) {
    return <p className="text-sm text-muted-foreground">Add a symbol to your watchlist on the dashboard first.</p>;
  }

  return (
    <form action={action} className="grid gap-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Side">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={side === s}
            onClick={() => setSide(s)}
            className={cn(
              "h-8 rounded-md text-sm font-medium capitalize transition-colors",
              side === s ? (s === "buy" ? "bg-up text-white" : "bg-down text-white") : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </button>
        ))}
      </div>
      <input type="hidden" name="side" value={side} />

      <div className="grid gap-2">
        <Label htmlFor="ticket-symbol">Symbol</Label>
        <select id="ticket-symbol" name="symbol" className={SELECT} value={symbol} onChange={(e) => setSymbol(e.target.value)}>
          {symbols.map((s) => (
            <option key={s.symbol} value={s.symbol}>
              {s.symbol} · {formatPrice(s.price)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="ticket-qty">Quantity</Label>
          {side === "sell" && current && (
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setQty(String(current.held))}>
              Sell all ({current.held})
            </button>
          )}
        </div>
        <Input id="ticket-qty" name="qty" type="number" min={0} step="any" required value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>

      <dl className="grid gap-1.5 rounded-lg border px-3 py-2.5 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Estimated {side === "buy" ? "cost" : "proceeds"}</dt><dd className="font-mono tabular-nums">{formatMoney(estimate)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Max trade size</dt><dd className={cn("font-mono tabular-nums", overMax && "text-down")}>{formatMoney(maxOrder)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Cash</dt><dd className="font-mono tabular-nums">{formatMoney(cash)}</dd></div>
      </dl>

      {overMax && <p className="text-sm text-down">Above your max trade size: this order will be rejected.</p>}
      {blocked && <p className="text-sm text-down">Trading is switched off. Only sells to close positions are allowed.</p>}

      <FormMessage state={state} />
      <SubmitButton className={side === "buy" ? "bg-up hover:bg-up/90" : "bg-down hover:bg-down/90"}>
        Place paper {side} order
      </SubmitButton>
      <p className="text-xs text-muted-foreground">Market order, filled at a fresh price. Paper money only: nothing is sent to a broker.</p>
    </form>
  );
}

export function KillSwitch({ enabled, reason }: { enabled: boolean; reason: string | null }) {
  const [state, action] = useActionState(setTradingEnabled, undefined);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
      <div className="flex items-center gap-3">
        <span className={cn("grid size-10 place-items-center rounded-full", enabled ? "bg-up/12 text-up" : "bg-down/12 text-down")}>
          <Power className="size-5" />
        </span>
        <div>
          <p className="font-medium">{enabled ? "Trading is on" : "Trading is off"}</p>
          <p className="text-sm text-muted-foreground">
            {enabled
              ? "Orders are allowed within your limits."
              : `New positions and all automated orders are blocked${reason ? `: ${reason}` : ""}. You can still sell to close by hand.`}
          </p>
        </div>
      </div>
      {enabled && <Input name="reason" placeholder="Reason (optional), e.g. away this week" maxLength={300} />}
      <FormMessage state={state} />
      <SubmitButton variant={enabled ? "destructive" : "default"} className="justify-self-start">
        <Power /> {enabled ? "Switch trading off" : "Switch trading back on"}
      </SubmitButton>
    </form>
  );
}

export function RiskLimitsForm({
  values,
}: {
  values: { max_order_notional: number; max_daily_loss: number; max_orders_per_day: number; max_quote_age_seconds: number; timezone: string };
}) {
  const [state, action] = useActionState(updateRiskLimits, undefined);
  const field = (id: string, label: string, hint: string, props: React.ComponentProps<typeof Input>) => (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} required {...props} />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("max_order_notional", "Max trade size (USD)", "Largest single buy, at the fill price.", { type: "number", min: 1, step: "any", defaultValue: values.max_order_notional })}
        {field("max_daily_loss", "Daily loss limit (USD)", "Once equity is down this much today, new positions are blocked until tomorrow.", { type: "number", min: 1, step: "any", defaultValue: values.max_daily_loss })}
        {field("max_orders_per_day", "Max orders per day", "Stops a runaway strategy from over-trading.", { type: "number", min: 1, step: 1, defaultValue: values.max_orders_per_day })}
        {field("max_quote_age_seconds", "Oldest usable price (seconds)", "Orders are refused if the last price is older than this.", { type: "number", min: 10, step: 1, defaultValue: values.max_quote_age_seconds })}
        {field("timezone", "Trading day time zone", "When “today” starts for the daily limits.", { defaultValue: values.timezone, maxLength: 64 })}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="justify-self-start">Save limits</SubmitButton>
    </form>
  );
}

export function ResetAccountForm({ startingCash }: { startingCash: number }) {
  const [state, action] = useActionState(resetPaperAccount, undefined);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)} className="justify-self-start">
        Reset paper account…
      </Button>
    );
  }
  return (
    <form action={action} className="grid max-w-sm gap-3">
      <p className="text-sm text-muted-foreground">Closes every paper position and restarts with fresh cash. Order history is kept.</p>
      <div className="grid gap-1.5">
        <Label htmlFor="reset-cash">New starting cash (USD)</Label>
        <Input id="reset-cash" name="starting_cash" type="number" min={1} step="any" defaultValue={startingCash} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="reset-confirm">Type RESET to confirm</Label>
        <Input id="reset-confirm" name="confirm" autoComplete="off" required />
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton variant="destructive">Reset account</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
