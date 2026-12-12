-- PRODUCT migration (Ivan Auto Trading Platform). Paper trading, safety limits and the off switch.
--
-- Every order goes through public.place_paper_order(). It checks the off switch, the max trade size,
-- the daily loss limit and the daily order count, then fills, all in one transaction inside the
-- database. Screens, scripts and future strategies can only call that function: the order, position
-- and account tables are read-only to signed-in users, so no client can skip the checks.
--
-- Prices come from the core history engine: metric key 'price:<SYMBOL>' (e.g. 'price:BTC/USD').
-- That is also what makes price alerts work: they are ordinary core alert rules on those metrics.
--
-- Live trading is not built. trading_accounts.mode is constrained to 'paper'; enabling live trading
-- must be a deliberate new migration, not a setting.

create type public.asset_class as enum ('crypto', 'forex', 'stock');
create type public.order_side as enum ('buy', 'sell');
create type public.order_status as enum ('filled', 'rejected');
create type public.order_source as enum ('manual', 'strategy');

-- Symbols: stocks as 'AAPL'; crypto and forex as '<BASE>/USD'. Everything is priced in USD for now.
create table public.watchlist (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  symbol text not null,
  asset_class public.asset_class not null,
  created_at timestamptz not null default now(),
  unique (org_id, symbol),
  constraint watchlist_symbol_format check (
    (asset_class = 'stock' and symbol ~ '^[A-Z][A-Z0-9.]{0,9}$')
    or (asset_class <> 'stock' and symbol ~ '^[A-Z0-9]{2,10}/USD$')
  )
);

create table public.trading_accounts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations (id) on delete cascade,
  name text not null default 'Paper account',
  mode text not null default 'paper' constraint trading_accounts_paper_only check (mode = 'paper'),
  starting_cash numeric(20, 2) not null check (starting_cash > 0),
  cash numeric(28, 10) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trading_accounts_updated_at before update on public.trading_accounts
  for each row execute function private.set_updated_at();

create table public.positions (
  account_id uuid not null references public.trading_accounts (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  symbol text not null,
  asset_class public.asset_class not null,
  qty numeric(28, 10) not null default 0 check (qty >= 0),   -- long-only
  avg_price numeric(28, 10) not null default 0,
  realized_pnl numeric(28, 10) not null default 0,
  updated_at timestamptz not null default now(),
  primary key (account_id, symbol)
);
create index positions_org_idx on public.positions (org_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  account_id uuid not null references public.trading_accounts (id) on delete cascade,
  symbol text not null,
  asset_class public.asset_class,
  side public.order_side not null,
  qty numeric(28, 10) not null,
  status public.order_status not null,
  price numeric(28, 10),
  notional numeric(28, 10),
  realized_pnl numeric(28, 10),
  reject_reason text,
  source public.order_source not null default 'manual',
  placed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index orders_account_time_idx on public.orders (account_id, created_at desc);
create index orders_org_idx on public.orders (org_id);
create index orders_placed_by_idx on public.orders (placed_by);

create table public.risk_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  max_order_notional numeric(20, 2) not null default 1000 check (max_order_notional > 0),
  max_daily_loss numeric(20, 2) not null default 500 check (max_daily_loss > 0),
  max_orders_per_day int not null default 50 check (max_orders_per_day between 1 and 10000),
  max_quote_age_seconds int not null default 300 check (max_quote_age_seconds between 10 and 604800),
  trading_enabled boolean not null default true,
  disabled_reason text check (char_length(disabled_reason) <= 300),
  timezone text not null default 'America/Los_Angeles',
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index risk_settings_updated_by_idx on public.risk_settings (updated_by);

-- Equity at the start of each trading day, the baseline for the daily loss limit.
create table public.account_day_marks (
  account_id uuid not null references public.trading_accounts (id) on delete cascade,
  day date not null,
  start_equity numeric(28, 10) not null,
  created_at timestamptz not null default now(),
  primary key (account_id, day)
);

-- Audit log of safety changes: limits edited, switch flipped, daily loss halts, account resets.
create table public.risk_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('limits_changed', 'switched_off', 'switched_on', 'daily_loss_halt', 'account_opened', 'account_reset')),
  detail jsonb not null default '{}'::jsonb,
  actor uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index risk_events_org_time_idx on public.risk_events (org_id, created_at desc);
create index risk_events_actor_idx on public.risk_events (actor);

-- Helpers ------------------------------------------------------------------
create or replace function private.latest_price(p_org uuid, p_symbol text, out price numeric, out as_of timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.value, p.recorded_at
  from public.metrics m
  join public.metric_points p on p.metric_id = m.id
  where m.org_id = p_org and m.key = 'price:' || p_symbol
  order by p.recorded_at desc
  limit 1;
$$;

-- Cash plus open positions at their latest price (falling back to cost when there is no price).
create or replace function private.account_equity(p_account uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select a.cash + coalesce((
    select sum(pos.qty * coalesce((select lp.price from private.latest_price(pos.org_id, pos.symbol) lp), pos.avg_price))
    from public.positions pos
    where pos.account_id = a.id and pos.qty > 0
  ), 0)
  from public.trading_accounts a where a.id = p_account;
$$;

create or replace function private.trading_day(p_org uuid)
returns date language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce((select r.timezone from public.risk_settings r where r.org_id = p_org), 'UTC'))::date;
$$;

-- Records today's starting equity once per day. Called before prices are refreshed and before each order.
create or replace function private.ensure_day_mark(p_account uuid, p_org uuid)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  v_day date := private.trading_day(p_org);
  v_start numeric;
begin
  insert into public.account_day_marks (account_id, day, start_equity)
  values (p_account, v_day, private.account_equity(p_account))
  on conflict (account_id, day) do nothing;
  select d.start_equity into v_start from public.account_day_marks d where d.account_id = p_account and d.day = v_day;
  return v_start;
end;
$$;

-- Public functions ---------------------------------------------------------
create or replace function public.open_paper_account(p_org uuid, p_starting_cash numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.has_org_role(p_org, array['owner','admin']::public.org_role[]) then
    raise exception 'Only owners and admins can open the paper account.' using errcode = '42501';
  end if;
  if p_starting_cash is null or p_starting_cash <= 0 or p_starting_cash > 100000000 then
    raise exception 'Starting cash must be between $1 and $100,000,000.' using errcode = '22023';
  end if;
  insert into public.trading_accounts (org_id, starting_cash, cash) values (p_org, p_starting_cash, p_starting_cash)
  on conflict (org_id) do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'This workspace already has a paper account.' using errcode = '23505';
  end if;
  insert into public.risk_settings (org_id, updated_by) values (p_org, (select auth.uid())) on conflict (org_id) do nothing;
  insert into public.risk_events (org_id, kind, detail, actor)
  values (p_org, 'account_opened', jsonb_build_object('starting_cash', p_starting_cash), (select auth.uid()));
  return v_id;
end;
$$;

-- Wipes paper positions and day marks and restarts with fresh cash. Order history is kept. Owners only.
create or replace function public.reset_paper_account(p_org uuid, p_starting_cash numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare v_acct public.trading_accounts; v_prev numeric;
begin
  if not private.has_org_role(p_org, array['owner']::public.org_role[]) then
    raise exception 'Only owners can reset the paper account.' using errcode = '42501';
  end if;
  if p_starting_cash is null or p_starting_cash <= 0 or p_starting_cash > 100000000 then
    raise exception 'Starting cash must be between $1 and $100,000,000.' using errcode = '22023';
  end if;
  select * into v_acct from public.trading_accounts where org_id = p_org for update;
  if not found then raise exception 'There is no paper account to reset.' using errcode = 'P0002'; end if;
  v_prev := private.account_equity(v_acct.id);
  delete from public.positions where account_id = v_acct.id;
  delete from public.account_day_marks where account_id = v_acct.id;
  update public.trading_accounts set cash = p_starting_cash, starting_cash = p_starting_cash where id = v_acct.id;
  insert into public.risk_events (org_id, kind, detail, actor)
  values (p_org, 'account_reset', jsonb_build_object('starting_cash', p_starting_cash, 'previous_equity', round(v_prev, 2)), (select auth.uid()));
end;
$$;

create or replace function public.mark_trading_day(p_org uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_acct uuid;
begin
  if not private.is_org_member(p_org) and (select auth.role()) is distinct from 'service_role' then
    raise exception 'Not a member of this workspace.' using errcode = '42501';
  end if;
  select id into v_acct from public.trading_accounts where org_id = p_org;
  if v_acct is not null then perform private.ensure_day_mark(v_acct, p_org); end if;
end;
$$;

create or replace function public.update_risk_settings(
  p_org uuid, p_max_order_notional numeric, p_max_daily_loss numeric,
  p_max_orders_per_day int, p_max_quote_age_seconds int, p_timezone text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.risk_settings;
begin
  if not private.has_org_role(p_org, array['owner','admin']::public.org_role[]) then
    raise exception 'Only owners and admins can change safety limits.' using errcode = '42501';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'Unknown time zone: %', p_timezone using errcode = '22023';
  end if;
  select * into v_old from public.risk_settings where org_id = p_org for update;
  if not found then raise exception 'Open a paper account first.' using errcode = 'P0002'; end if;
  update public.risk_settings set
    max_order_notional = p_max_order_notional,
    max_daily_loss = p_max_daily_loss,
    max_orders_per_day = p_max_orders_per_day,
    max_quote_age_seconds = p_max_quote_age_seconds,
    timezone = p_timezone,
    updated_by = (select auth.uid()),
    updated_at = now()
  where org_id = p_org;
  insert into public.risk_events (org_id, kind, detail, actor) values (p_org, 'limits_changed', jsonb_build_object(
    'before', jsonb_build_object('max_order_notional', v_old.max_order_notional, 'max_daily_loss', v_old.max_daily_loss,
      'max_orders_per_day', v_old.max_orders_per_day, 'max_quote_age_seconds', v_old.max_quote_age_seconds, 'timezone', v_old.timezone),
    'after', jsonb_build_object('max_order_notional', p_max_order_notional, 'max_daily_loss', p_max_daily_loss,
      'max_orders_per_day', p_max_orders_per_day, 'max_quote_age_seconds', p_max_quote_age_seconds, 'timezone', p_timezone)
  ), (select auth.uid()));
end;
$$;

-- The off switch. Off blocks every automated order and every new position; closing positions by hand still works.
create or replace function public.set_trading_enabled(p_org uuid, p_enabled boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_org_role(p_org, array['owner','admin']::public.org_role[]) then
    raise exception 'Only owners and admins can use the off switch.' using errcode = '42501';
  end if;
  update public.risk_settings set
    trading_enabled = p_enabled,
    disabled_reason = case when p_enabled then null else nullif(left(trim(p_reason), 300), '') end,
    updated_by = (select auth.uid()),
    updated_at = now()
  where org_id = p_org;
  if not found then raise exception 'Open a paper account first.' using errcode = 'P0002'; end if;
  insert into public.risk_events (org_id, kind, detail, actor)
  values (p_org, case when p_enabled then 'switched_on' else 'switched_off' end,
          jsonb_build_object('reason', nullif(trim(p_reason), '')), (select auth.uid()));
end;
$$;

-- Places a market order on the paper account at the latest recorded price. Returns
-- {order_id, status, reason, price, notional}. A rejected order is still recorded, with its reason.
create or replace function public.place_paper_order(
  p_org uuid, p_symbol text, p_side public.order_side, p_qty numeric,
  p_source public.order_source default 'manual'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_acct public.trading_accounts;
  v_risk public.risk_settings;
  v_class public.asset_class;
  v_price numeric;
  v_as_of timestamptz;
  v_pos public.positions;
  v_held numeric;
  v_notional numeric;
  v_reason text;
  v_count int;
  v_start numeric;
  v_equity numeric;
  v_loss numeric;
  v_realized numeric;
  v_order uuid;
  v_tz text;
begin
  if not private.has_org_role(p_org, array['owner','admin']::public.org_role[]) then
    raise exception 'Only owners and admins can place orders.' using errcode = '42501';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be more than zero.' using errcode = '22023';
  end if;

  -- Locking the account row makes orders on one account run one at a time.
  select * into v_acct from public.trading_accounts where org_id = p_org for update;
  if not found then raise exception 'Open a paper account first.' using errcode = 'P0002'; end if;
  select * into v_risk from public.risk_settings where org_id = p_org;
  if not found then raise exception 'Safety limits are missing for this account.' using errcode = 'P0002'; end if;
  v_tz := v_risk.timezone;

  select w.asset_class into v_class from public.watchlist w where w.org_id = p_org and w.symbol = p_symbol;
  select lp.price, lp.as_of into v_price, v_as_of from private.latest_price(p_org, p_symbol) lp;
  select * into v_pos from public.positions where account_id = v_acct.id and symbol = p_symbol for update;
  v_held := coalesce(v_pos.qty, 0);
  v_notional := p_qty * v_price;

  -- Checks, first failure wins. Sells only ever reduce a position (long-only), so they are allowed
  -- past the off switch and the daily loss limit when placed by hand.
  if v_class is null then
    v_reason := format('Add %s to your watchlist first.', p_symbol);
  elsif not v_risk.trading_enabled and (p_source = 'strategy' or p_side = 'buy') then
    v_reason := 'Trading is switched off' || coalesce(': ' || v_risk.disabled_reason, '') ||
      case when p_source = 'manual' then '. You can still sell to close positions.' else '.' end;
  elsif v_price is null then
    v_reason := format('There is no price for %s yet. Refresh prices first.', p_symbol);
  elsif v_as_of < now() - make_interval(secs => v_risk.max_quote_age_seconds) then
    v_reason := format('The last price for %s is from %s, older than your %s-second limit. Refresh prices first.',
      p_symbol, to_char(v_as_of at time zone v_tz, 'Mon DD HH24:MI'), v_risk.max_quote_age_seconds);
  elsif p_side = 'sell' and v_held < p_qty then
    v_reason := format('You hold %s %s. Paper trading is long-only, so you can sell at most that.', trim_scale(v_held), p_symbol);
  elsif p_side = 'buy' and v_notional > v_risk.max_order_notional then
    v_reason := format('This order is $%s, above your max trade size of $%s.',
      to_char(v_notional, 'FM999G999G999G990D00'), to_char(v_risk.max_order_notional, 'FM999G999G999G990D00'));
  elsif p_side = 'buy' and v_notional > v_acct.cash then
    v_reason := format('Not enough cash: the order is $%s and you have $%s.',
      to_char(v_notional, 'FM999G999G999G990D00'), to_char(v_acct.cash, 'FM999G999G999G990D00'));
  end if;

  if v_reason is null then
    select count(*) into v_count from public.orders o
    where o.account_id = v_acct.id and o.status = 'filled'
      and (o.created_at at time zone v_tz)::date = private.trading_day(p_org);
    if v_count >= v_risk.max_orders_per_day then
      v_reason := format('You have reached your limit of %s orders today.', v_risk.max_orders_per_day);
    end if;
  end if;

  if v_reason is null and p_side = 'buy' then
    v_start := private.ensure_day_mark(v_acct.id, p_org);
    v_equity := private.account_equity(v_acct.id);
    v_loss := v_start - v_equity;
    if v_loss >= v_risk.max_daily_loss then
      v_reason := format('Daily loss limit reached: down $%s today (limit $%s). New positions are blocked until tomorrow; you can still sell to close positions.',
        to_char(v_loss, 'FM999G999G999G990D00'), to_char(v_risk.max_daily_loss, 'FM999G999G999G990D00'));
      if not exists (
        select 1 from public.risk_events e where e.org_id = p_org and e.kind = 'daily_loss_halt'
          and (e.created_at at time zone v_tz)::date = private.trading_day(p_org)
      ) then
        insert into public.risk_events (org_id, kind, detail, actor)
        values (p_org, 'daily_loss_halt', jsonb_build_object('loss', round(v_loss, 2), 'limit', v_risk.max_daily_loss), (select auth.uid()));
      end if;
    end if;
  end if;

  if v_reason is not null then
    insert into public.orders (org_id, account_id, symbol, asset_class, side, qty, status, price, notional, reject_reason, source, placed_by)
    values (p_org, v_acct.id, p_symbol, v_class, p_side, p_qty, 'rejected', v_price, v_notional, v_reason, p_source, (select auth.uid()))
    returning id into v_order;
    return jsonb_build_object('order_id', v_order, 'status', 'rejected', 'reason', v_reason, 'price', v_price, 'notional', v_notional);
  end if;

  -- Fill.
  perform private.ensure_day_mark(v_acct.id, p_org);
  if p_side = 'buy' then
    insert into public.positions as pos (account_id, org_id, symbol, asset_class, qty, avg_price)
    values (v_acct.id, p_org, p_symbol, v_class, p_qty, v_price)
    on conflict (account_id, symbol) do update set
      avg_price = (pos.qty * pos.avg_price + excluded.qty * excluded.avg_price) / (pos.qty + excluded.qty),
      qty = pos.qty + excluded.qty,
      updated_at = now();
    update public.trading_accounts set cash = cash - v_notional where id = v_acct.id;
  else
    v_realized := (v_price - v_pos.avg_price) * p_qty;
    update public.positions set
      qty = qty - p_qty,
      realized_pnl = realized_pnl + v_realized,
      updated_at = now()
    where account_id = v_acct.id and symbol = p_symbol;
    update public.trading_accounts set cash = cash + v_notional where id = v_acct.id;
  end if;

  insert into public.orders (org_id, account_id, symbol, asset_class, side, qty, status, price, notional, realized_pnl, source, placed_by)
  values (p_org, v_acct.id, p_symbol, v_class, p_side, p_qty, 'filled', v_price, v_notional, v_realized, p_source, (select auth.uid()))
  returning id into v_order;
  return jsonb_build_object('order_id', v_order, 'status', 'filled', 'reason', null, 'price', v_price, 'notional', v_notional);
end;
$$;

-- Privileges and row-level security ------------------------------------------
revoke all on public.watchlist, public.trading_accounts, public.positions, public.orders,
  public.risk_settings, public.account_day_marks, public.risk_events from anon, authenticated;
grant select, insert, delete on public.watchlist to authenticated;
grant select on public.trading_accounts, public.positions, public.orders, public.risk_settings,
  public.account_day_marks, public.risk_events to authenticated;   -- written only through the functions above
grant all on public.watchlist, public.trading_accounts, public.positions, public.orders,
  public.risk_settings, public.account_day_marks, public.risk_events to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter table public.watchlist enable row level security;
alter table public.trading_accounts enable row level security;
alter table public.positions enable row level security;
alter table public.orders enable row level security;
alter table public.risk_settings enable row level security;
alter table public.account_day_marks enable row level security;
alter table public.risk_events enable row level security;

create policy "watchlist: members read" on public.watchlist for select to authenticated using (private.is_org_member(org_id));
create policy "watchlist: admins add" on public.watchlist for insert to authenticated
  with check (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));
create policy "watchlist: admins remove" on public.watchlist for delete to authenticated
  using (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));
create policy "accounts: members read" on public.trading_accounts for select to authenticated using (private.is_org_member(org_id));
create policy "positions: members read" on public.positions for select to authenticated using (private.is_org_member(org_id));
create policy "orders: members read" on public.orders for select to authenticated using (private.is_org_member(org_id));
create policy "risk: members read" on public.risk_settings for select to authenticated using (private.is_org_member(org_id));
create policy "day marks: members read" on public.account_day_marks for select to authenticated
  using (exists (select 1 from public.trading_accounts a where a.id = account_id and private.is_org_member(a.org_id)));
create policy "risk events: members read" on public.risk_events for select to authenticated using (private.is_org_member(org_id));

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

revoke execute on function
  public.open_paper_account(uuid, numeric), public.reset_paper_account(uuid, numeric), public.mark_trading_day(uuid),
  public.update_risk_settings(uuid, numeric, numeric, int, int, text), public.set_trading_enabled(uuid, boolean, text),
  public.place_paper_order(uuid, text, public.order_side, numeric, public.order_source)
from public, anon;
grant execute on function
  public.open_paper_account(uuid, numeric), public.reset_paper_account(uuid, numeric), public.mark_trading_day(uuid),
  public.update_risk_settings(uuid, numeric, numeric, int, int, text), public.set_trading_enabled(uuid, boolean, text),
  public.place_paper_order(uuid, text, public.order_side, numeric, public.order_source)
to authenticated, service_role;

-- Personal use: invite-only. Allowlist the owner's email before signing up:
--   insert into private.signup_allowlist (email, note) values ('you@example.com', 'owner');
update private.app_config set public_signup = false where id;
