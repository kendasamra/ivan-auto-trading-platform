import { Suspense } from "react";
import Link from "next/link";
import { BellPlus, Power, ShieldAlert, Wallet } from "lucide-react";
import { requireOrg } from "@/core/auth/session";
import { dateTime } from "@/core/metrics/format";
import { Badge } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui/card";
import { Skeleton } from "@/core/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/core/ui/table";
import { cn } from "@/core/lib/utils";
import { getRiskEvents, getTradingSnapshot, type TradingSnapshot } from "@/modules/trading/queries";
import { removeFromWatchlist } from "@/modules/trading/actions";
import {
  AddSymbolForm,
  KillSwitch,
  OpenAccountForm,
  RefreshPricesButton,
  ResetAccountForm,
  RiskLimitsForm,
  TradeTicket,
} from "@/modules/trading/forms";
import { formatMoney, formatPrice, formatQty } from "@/modules/trading/symbols";

const tone = (v: number | null) => (v === null || Math.abs(v) < 0.005 ? "" : v > 0 ? "text-up" : "text-down");
const num = "font-mono tabular-nums";

function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

function OpenAccount() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Wallet className="size-5" /> Open your paper account</CardTitle>
        <CardDescription>
          Practice with simulated money first. Orders fill at real market prices but nothing is sent to a broker.
          Safety limits start at a $1,000 max trade and a $500 daily loss limit; change them on the Safety page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OpenAccountForm />
      </CardContent>
    </Card>
  );
}

function SwitchedOffBanner({ snap }: { snap: TradingSnapshot }) {
  if (snap.risk.trading_enabled) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-down/30 bg-down/8 px-4 py-3 text-sm">
      <Power className="size-4 text-down" />
      <span className="font-medium">Trading is switched off{snap.risk.disabled_reason ? `: ${snap.risk.disabled_reason}` : ""}.</span>
      <span className="text-muted-foreground">Only manual sells to close positions are allowed.</span>
      <Button asChild size="sm" variant="outline" className="ml-auto"><Link href="/risk">Safety settings</Link></Button>
    </div>
  );
}

function Kpi({ label, value, className, children }: { label: string; value: string; className?: string; children?: React.ReactNode }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="grid gap-1 px-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("text-xl font-semibold", num, className)}>{value}</p>
        {children}
      </CardContent>
    </Card>
  );
}

function LossMeter({ pnl, limit }: { pnl: number; limit: number }) {
  const used = Math.min(1, Math.max(0, -pnl / limit));
  return (
    <div className="grid gap-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full", used >= 1 ? "bg-down" : used >= 0.6 ? "bg-warn" : "bg-up")} style={{ width: `${used * 100}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {used >= 1 ? "Daily loss limit reached" : `${formatMoney(limit - Math.max(0, -pnl))} left of ${formatMoney(limit)} daily loss limit`}
      </p>
    </div>
  );
}

function OrdersTable({ orders, empty }: { orders: TradingSnapshot["orders"]; empty: string }) {
  if (orders.length === 0) return <p className="px-5 pb-5 text-sm text-muted-foreground">{empty}</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-5">Time</TableHead>
          <TableHead>Order</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="pr-5">Result</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((o) => (
          <TableRow key={o.id}>
            <TableCell className="pl-5 whitespace-nowrap text-muted-foreground">{dateTime(o.created_at)}</TableCell>
            <TableCell className="whitespace-nowrap">
              <span className={cn("font-medium capitalize", o.side === "buy" ? "text-up" : "text-down")}>{o.side}</span>{" "}
              {formatQty(o.qty)} {o.symbol}
              {o.source === "strategy" && <Badge variant="secondary" className="ml-2">bot</Badge>}
            </TableCell>
            <TableCell className={cn("text-right", num)}>{formatPrice(o.price)}</TableCell>
            <TableCell className={cn("text-right", num)}>{formatMoney(o.notional)}</TableCell>
            <TableCell className="max-w-md pr-5">
              {o.status === "filled" ? (
                <span className="flex items-center gap-2">
                  <Badge variant="up">Filled</Badge>
                  {o.realized_pnl !== null && <span className={cn("text-xs", num, tone(o.realized_pnl))}>{formatMoney(o.realized_pnl, { signed: true })}</span>}
                </span>
              ) : (
                <span className="grid gap-1">
                  <Badge variant="down" className="justify-self-start">Rejected</Badge>
                  <span className="text-xs whitespace-normal text-muted-foreground">{o.reject_reason}</span>
                </span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function PositionsCard({ snap }: { snap: TradingSnapshot }) {
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-4">
        <CardTitle>Positions</CardTitle>
      </CardHeader>
      {snap.positions.length === 0 ? (
        <p className="px-6 pb-6 text-sm text-muted-foreground">No open positions. Place a paper order on the Trade page.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Symbol</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Avg cost</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead className="pr-5 text-right">Unrealized</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {snap.positions.map((p) => (
              <TableRow key={p.symbol}>
                <TableCell className="pl-5 font-medium">{p.symbol}</TableCell>
                <TableCell className={cn("text-right", num)}>{formatQty(p.qty)}</TableCell>
                <TableCell className={cn("text-right", num)}>{formatPrice(p.avgPrice)}</TableCell>
                <TableCell className={cn("text-right", num)}>{formatPrice(p.price)}</TableCell>
                <TableCell className={cn("text-right", num)}>{formatMoney(p.marketValue)}</TableCell>
                <TableCell className={cn("pr-5 text-right", num, tone(p.unrealized))}>{formatMoney(p.unrealized, { signed: true })}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

function WatchlistCard({ snap }: { snap: TradingSnapshot }) {
  const held = new Set(snap.positions.map((p) => p.symbol));
  return (
    <Card className="gap-4">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle>Watchlist</CardTitle>
          <CardDescription>Price alerts are checked every time a price is recorded.</CardDescription>
        </div>
        <RefreshPricesButton />
      </CardHeader>
      <CardContent className="grid gap-4">
        {snap.watchlist.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {snap.watchlist.map((w) => (
              <li key={w.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{w.symbol}</p>
                  <p className="text-xs text-muted-foreground">
                    {w.asset_class}
                    {w.quote ? ` · ${dateTime(w.quote.asOf)}` : " · no price yet"}
                    {w.quote?.source === "ecb-daily" && " · daily reference rate"}
                  </p>
                </div>
                <span className={num}>{formatPrice(w.quote?.price)}</span>
                {w.quote && (
                  <Button asChild size="icon" variant="ghost" title={`History and alerts for ${w.symbol}`}>
                    <Link href={`/metrics/${w.quote.metricId}`}><BellPlus /></Link>
                  </Button>
                )}
                {!held.has(w.symbol) && (
                  <form action={removeFromWatchlist}>
                    <input type="hidden" name="symbol" value={w.symbol} />
                    <Button type="submit" size="sm" variant="ghost" className="text-muted-foreground">Remove</Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        <AddSymbolForm />
      </CardContent>
    </Card>
  );
}

async function Dashboard() {
  const { org } = await requireOrg();
  const snap = await getTradingSnapshot(org.id);
  if (!snap) return <OpenAccount />;
  return (
    <>
      <SwitchedOffBanner snap={snap} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Equity" value={formatMoney(snap.equity)} />
        <Kpi label="Cash" value={formatMoney(snap.account.cash)} />
        <Kpi label="Today" value={formatMoney(snap.todayPnl, { signed: true })} className={tone(snap.todayPnl)}>
          <LossMeter pnl={snap.todayPnl} limit={snap.risk.max_daily_loss} />
        </Kpi>
        <Kpi label="Since start" value={formatMoney(snap.totalPnl, { signed: true })} className={tone(snap.totalPnl)}>
          <p className="text-xs text-muted-foreground">from {formatMoney(snap.account.startingCash)} paper cash</p>
        </Kpi>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid content-start gap-6">
          <PositionsCard snap={snap} />
          <Card className="gap-0 pb-0">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle>Recent orders</CardTitle>
              <Button asChild size="sm"><Link href="/trade">Trade</Link></Button>
            </CardHeader>
            <OrdersTable orders={snap.orders.slice(0, 8)} empty="No orders yet." />
          </Card>
        </div>
        <WatchlistCard snap={snap} />
      </div>
    </>
  );
}

const fallback = (
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
  </div>
);

export function DashboardView() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div className="flex items-center gap-3">
        <PageTitle title="Dashboard" sub="Paper account: simulated money, real prices." />
        <Badge variant="warn" className="ml-auto">Paper</Badge>
      </div>
      <Suspense fallback={fallback}><Dashboard /></Suspense>
    </div>
  );
}

async function Trade() {
  const { org } = await requireOrg();
  const snap = await getTradingSnapshot(org.id);
  if (!snap) return <OpenAccount />;
  const held = new Map(snap.positions.map((p) => [p.symbol, p.qty]));
  const symbols = snap.watchlist.map((w) => ({ symbol: w.symbol, price: w.quote?.price ?? null, held: held.get(w.symbol) ?? 0 }));
  return (
    <>
      <SwitchedOffBanner snap={snap} />
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <Card className="self-start">
          <CardHeader><CardTitle>New order</CardTitle></CardHeader>
          <CardContent>
            <TradeTicket symbols={symbols} maxOrder={snap.risk.max_order_notional} cash={snap.account.cash} tradingEnabled={snap.risk.trading_enabled} />
          </CardContent>
        </Card>
        <Card className="gap-0 pb-0">
          <CardHeader className="pb-4">
            <CardTitle>Order history</CardTitle>
            <CardDescription>Rejected orders show which safety check stopped them.</CardDescription>
          </CardHeader>
          <OrdersTable orders={snap.orders} empty="No orders yet." />
        </Card>
      </div>
    </>
  );
}

export function TradeView() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <PageTitle title="Trade" sub="Market orders on your paper account, checked against your safety limits." />
      <Suspense fallback={<Skeleton className="h-96" />}><Trade /></Suspense>
    </div>
  );
}

const EVENT_LABEL: Record<string, string> = {
  limits_changed: "Limits changed",
  switched_off: "Trading switched off",
  switched_on: "Trading switched on",
  daily_loss_halt: "Daily loss limit hit",
  account_opened: "Paper account opened",
  account_reset: "Paper account reset",
};

function eventDetail(kind: string, d: Record<string, unknown>) {
  if (kind === "switched_off" && d.reason) return String(d.reason);
  if (kind === "daily_loss_halt") return `Down ${formatMoney(Number(d.loss))}, limit ${formatMoney(Number(d.limit))}`;
  if (kind === "account_opened" || kind === "account_reset") return `Starting cash ${formatMoney(Number(d.starting_cash))}`;
  if (kind === "limits_changed") {
    const b = (d.before ?? {}) as Record<string, unknown>;
    const a = (d.after ?? {}) as Record<string, unknown>;
    const names: Record<string, string> = {
      max_order_notional: "max trade", max_daily_loss: "daily loss", max_orders_per_day: "orders/day",
      max_quote_age_seconds: "price age", timezone: "time zone",
    };
    return Object.keys(names).filter((k) => String(b[k]) !== String(a[k])).map((k) => `${names[k]} ${b[k]} → ${a[k]}`).join(", ") || "No change";
  }
  return "";
}

async function Risk() {
  const { org } = await requireOrg();
  const snap = await getTradingSnapshot(org.id);
  if (!snap) return <OpenAccount />;
  const events = await getRiskEvents(org.id);
  const canEdit = org.role !== "member";
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="grid content-start gap-6">
        <Card>
          <CardHeader><CardTitle>Off switch</CardTitle></CardHeader>
          <CardContent>
            {canEdit ? <KillSwitch enabled={snap.risk.trading_enabled} reason={snap.risk.disabled_reason} /> : <p className="text-sm">Trading is {snap.risk.trading_enabled ? "on" : "off"}.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Safety limits</CardTitle>
            <CardDescription>Checked by the database on every order, manual or automated. Today: {snap.ordersToday} of {snap.risk.max_orders_per_day} orders.</CardDescription>
          </CardHeader>
          <CardContent>
            {canEdit ? <RiskLimitsForm values={snap.risk} /> : <p className="text-sm text-muted-foreground">Only owners and admins can change limits.</p>}
          </CardContent>
        </Card>
        {org.role === "owner" && (
          <Card>
            <CardHeader><CardTitle>Paper account</CardTitle></CardHeader>
            <CardContent className="grid"><ResetAccountForm startingCash={snap.account.startingCash} /></CardContent>
          </Card>
        )}
      </div>
      <Card className="gap-0 self-start pb-0">
        <CardHeader className="pb-4">
          <CardTitle>Safety log</CardTitle>
          <CardDescription>Every change to limits, the off switch and the account.</CardDescription>
        </CardHeader>
        {events.length === 0 ? (
          <p className="px-6 pb-6 text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          <ul className="divide-y border-t">
            {events.map((e) => (
              <li key={e.id} className="flex gap-3 px-5 py-2.5 text-sm">
                <ShieldAlert className={cn("mt-0.5 size-4 shrink-0", e.kind === "daily_loss_halt" || e.kind === "switched_off" ? "text-down" : "text-muted-foreground")} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{EVENT_LABEL[e.kind] ?? e.kind}</p>
                  <p className="text-xs text-muted-foreground">{eventDetail(e.kind, (e.detail ?? {}) as Record<string, unknown>)}</p>
                </div>
                <span className="text-xs whitespace-nowrap text-muted-foreground">{dateTime(e.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function RiskView() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <PageTitle title="Safety" sub="Max trade size, daily loss limit and the off switch." />
      <Suspense fallback={<Skeleton className="h-96" />}><Risk /></Suspense>
    </div>
  );
}
