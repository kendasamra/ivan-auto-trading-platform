# Ivan Auto Trading Platform

Personal paper trading for crypto, forex and stocks, built on [core-template](https://github.com/kendasamra/core-template).
Paper only: no order is ever sent to a broker.

## What's in it
| Page | What it does |
| --- | --- |
| Dashboard | Equity, cash, today's P&L against the daily loss limit, positions, recent orders, watchlist |
| Trade | Market order ticket (buy/sell) and full order history, with the reason for every rejected order |
| Price alerts | Core alerts engine on price metrics: above/below a level, or moves by a % |
| Price history | Core history engine: charts of every recorded price |
| Safety | Off switch, safety limits, paper account reset, safety log |

## Safety limits (enforced in the database)
Every order, manual or automated, goes through `place_paper_order()` in
`supabase/migrations/20261212210000_trading_paper.sql`. Order, position and account tables are read-only to the
app, so nothing can skip these checks:

- **Off switch**: blocks every new position and every automated (`strategy`) order. Manual sells to close stay allowed.
- **Max trade size**: largest single buy in USD.
- **Daily loss limit**: once equity is down this much since the start of the trading day, buys are blocked until
  tomorrow (sells still allowed). The day's starting equity is recorded at the first price refresh or order of the day.
- **Max orders per day**: stops a runaway strategy.
- **Oldest usable price**: refuses to fill on a stale price.
- Long-only: you can't sell more than you hold.

Every change to limits, the switch or the account is written to `risk_events` (the Safety log).

## Prices
| Market | Source | Key needed |
| --- | --- | --- |
| Crypto (`BTC/USD`) | Coinbase public spot price | No |
| Forex (`EUR/USD`) | ECB daily reference rate (Frankfurter). Changes once a day: practice only | No |
| Stocks (`AAPL`) | Alpaca market data, free IEX feed | Alpaca paper keys |

Only pairs priced in US dollars for now. Prices are recorded as core metrics (`price:<SYMBOL>`), which is what
drives history charts and price alerts. They refresh when you press Refresh prices, before each order, and on
`GET /api/cron/prices` (Bearer `CRON_SECRET`) if you schedule it.

## Brokers
`modules/trading/brokers/types.ts` defines the `Broker` interface; `paper.ts` is the only adapter. A live adapter
must not be added without a database risk gate in front of it (the same checks as `place_paper_order`), and
`trading_accounts.mode` is constrained to `'paper'` until a deliberate migration changes it.

## Setup
1. Create the Supabase project and apply every file in `supabase/migrations/` in order.
2. Allowlist your email (the app is invite-only):
   `insert into private.signup_allowlist (email, note) values ('you@example.com', 'owner');`
3. Copy `.env.example` to `.env.local` and fill in the URL and publishable key (plus Alpaca keys for stocks).
4. Regenerate `db/database.types.ts` from the project (the trading types are hand-written until then).
5. `npm install`, `npm run dev`, sign up, create your workspace, open the paper account.

The core is documented in `core/README.md`.
