-- CORE migration (industry-neutral).
-- History engine: any number tracked over time (metrics + metric_points).
-- Alerts engine: rules on a metric, evaluated in the database whenever a new value arrives,
-- producing alert events, in-app notifications and a delivery queue for email/SMS.

create type public.alert_condition as enum ('below', 'above', 'drops_by_pct', 'rises_by_pct');
create type public.alert_recipients as enum ('me', 'admins', 'everyone');

create table public.metrics (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 200),
  label text not null check (char_length(label) between 1 and 200),
  unit text check (char_length(unit) <= 20),
  subject_type text,   -- optional link to a product entity, e.g. 'part'
  subject_id text,
  created_at timestamptz not null default now(),
  unique (org_id, key)
);
create index metrics_subject_idx on public.metrics (org_id, subject_type, subject_id);

create table public.metric_points (
  id bigint generated always as identity primary key,
  metric_id uuid not null references public.metrics (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  value numeric not null,
  recorded_at timestamptz not null default now(),
  source text
);
create index metric_points_metric_time_idx on public.metric_points (metric_id, recorded_at desc);
create index metric_points_org_idx on public.metric_points (org_id);

create table public.alert_rules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  metric_id uuid not null references public.metrics (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  condition public.alert_condition not null,
  threshold numeric not null,
  window_days int not null default 1 check (window_days between 1 and 365),
  cooldown_minutes int not null default 60 check (cooldown_minutes between 0 and 43200),
  recipients public.alert_recipients not null default 'me',
  channels text[] not null default array['in_app'] check (channels <@ array['in_app','email','sms'] and cardinality(channels) > 0),
  enabled boolean not null default true,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  last_state boolean not null default false,
  last_triggered_at timestamptz
);
create index alert_rules_metric_idx on public.alert_rules (metric_id) where enabled;
create index alert_rules_org_idx on public.alert_rules (org_id);
create index alert_rules_created_by_idx on public.alert_rules (created_by);

create table public.alert_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  rule_id uuid not null references public.alert_rules (id) on delete cascade,
  metric_id uuid not null references public.metrics (id) on delete cascade,
  value numeric not null,
  reference_value numeric,
  message text not null,
  created_at timestamptz not null default now()
);
create index alert_events_org_created_idx on public.alert_events (org_id, created_at desc);
create index alert_events_rule_idx on public.alert_events (rule_id);
create index alert_events_metric_idx on public.alert_events (metric_id);

create table public.notifications (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  link text,
  alert_event_id bigint references public.alert_events (id) on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_org_idx on public.notifications (org_id);
create index notifications_event_idx on public.notifications (alert_event_id);

-- Email/SMS queue: written by the database, sent by a server job (service role only).
create table public.notification_deliveries (
  id bigint generated always as identity primary key,
  notification_id bigint not null references public.notifications (id) on delete cascade,
  channel text not null check (channel in ('email', 'sms')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notification_deliveries_pending_idx on public.notification_deliveries (created_at) where status = 'pending';
create index notification_deliveries_notification_idx on public.notification_deliveries (notification_id);

create or replace function private.set_org_from_metric()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select m.org_id into new.org_id from public.metrics m where m.id = new.metric_id;
  if new.org_id is null then
    raise exception 'metric not found' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger metric_points_set_org before insert or update of metric_id on public.metric_points
  for each row execute function private.set_org_from_metric();
create trigger alert_rules_set_org before insert or update of metric_id on public.alert_rules
  for each row execute function private.set_org_from_metric();

create or replace function private.fmt_num(p numeric)
returns text language sql immutable set search_path = '' as $$
  select case
    when p is null then ''
    when abs(p) >= 1000 then regexp_replace(regexp_replace(to_char(round(p, 2), 'FM999G999G999G999G990D99'), '0+$', ''), '[.,]$', '')
    else trim_scale(p)::text
  end;
$$;

-- Evaluate every enabled rule on a metric when a new latest value arrives. Fires only when the
-- condition turns true (crossing), never while it stays true, and never within the cooldown.
create or replace function private.evaluate_alerts(p_point public.metric_points)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.alert_rules;
  m public.metrics;
  v_ref numeric;
  v_cond boolean;
  v_change numeric;
  v_msg text;
  v_event bigint;
  v_notif bigint;
  v_user uuid;
  v_ch text;
begin
  if exists (
    select 1 from public.metric_points p
    where p.metric_id = p_point.metric_id and p.recorded_at > p_point.recorded_at
  ) then
    return;
  end if;

  select * into m from public.metrics where id = p_point.metric_id;

  for r in
    select * from public.alert_rules where metric_id = p_point.metric_id and enabled for update
  loop
    v_ref := null;
    v_change := null;
    if r.condition = 'below' then
      v_cond := p_point.value < r.threshold;
    elsif r.condition = 'above' then
      v_cond := p_point.value > r.threshold;
    else
      select p.value into v_ref from public.metric_points p
      where p.metric_id = p_point.metric_id
        and p.recorded_at <= p_point.recorded_at - make_interval(days => r.window_days)
      order by p.recorded_at desc limit 1;
      if v_ref is null or v_ref = 0 then
        v_cond := false;
      else
        v_change := (p_point.value - v_ref) / abs(v_ref) * 100;
        v_cond := case when r.condition = 'drops_by_pct' then -v_change >= r.threshold else v_change >= r.threshold end;
      end if;
    end if;

    if v_cond and not r.last_state
       and (r.last_triggered_at is null or r.last_triggered_at + make_interval(mins => r.cooldown_minutes) <= now()) then
      v_msg := m.label || ' is ' || private.fmt_num(p_point.value) || coalesce(' ' || m.unit, '') ||
        case r.condition
          when 'below' then ', below your ' || private.fmt_num(r.threshold) || ' threshold'
          when 'above' then ', above your ' || private.fmt_num(r.threshold) || ' threshold'
          when 'drops_by_pct' then ', down ' || round(-v_change, 1) || '% over ' || r.window_days || ' day' || case when r.window_days = 1 then '' else 's' end
          else ', up ' || round(v_change, 1) || '% over ' || r.window_days || ' day' || case when r.window_days = 1 then '' else 's' end
        end || '.';

      insert into public.alert_events (org_id, rule_id, metric_id, value, reference_value, message)
      values (r.org_id, r.id, r.metric_id, p_point.value, v_ref, v_msg)
      returning id into v_event;

      for v_user in
        select distinct u from (
          select r.created_by as u where r.recipients = 'me'
          union all
          select ms.user_id from public.memberships ms
          where ms.org_id = r.org_id
            and (r.recipients = 'everyone' or (r.recipients = 'admins' and ms.role in ('owner', 'admin')))
        ) x
        where u is not null
          and exists (select 1 from public.memberships ms2 where ms2.org_id = r.org_id and ms2.user_id = x.u)
      loop
        insert into public.notifications (org_id, user_id, title, body, link, alert_event_id)
        values (r.org_id, v_user, r.name, v_msg, '/metrics/' || r.metric_id, v_event)
        returning id into v_notif;

        foreach v_ch in array r.channels loop
          if v_ch in ('email', 'sms') then
            insert into public.notification_deliveries (notification_id, channel) values (v_notif, v_ch);
          end if;
        end loop;
      end loop;

      update public.alert_rules set last_state = true, last_triggered_at = now() where id = r.id;
    elsif v_cond is distinct from r.last_state then
      update public.alert_rules set last_state = coalesce(v_cond, false) where id = r.id;
    end if;
  end loop;
end;
$$;

create or replace function private.on_metric_point()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.evaluate_alerts(new);
  return null;
end;
$$;

create trigger metric_points_evaluate after insert on public.metric_points
  for each row execute function private.on_metric_point();

-- Record a value, creating the metric on first use. Runs as the caller, so RLS applies.
create or replace function public.record_metric(
  p_org uuid, p_key text, p_label text, p_value numeric,
  p_unit text default null, p_recorded_at timestamptz default now(), p_source text default null,
  p_subject_type text default null, p_subject_id text default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_metric uuid;
begin
  insert into public.metrics (org_id, key, label, unit, subject_type, subject_id)
  values (p_org, p_key, p_label, p_unit, p_subject_type, p_subject_id)
  on conflict (org_id, key) do update
    set label = excluded.label,
        unit = coalesce(excluded.unit, public.metrics.unit)
  returning id into v_metric;

  insert into public.metric_points (metric_id, org_id, value, recorded_at, source)
  values (v_metric, p_org, p_value, coalesce(p_recorded_at, now()), p_source);
  return v_metric;
end;
$$;

-- Chart-ready series: one row per bucket (hour or day) with first/min/max/last values.
create or replace function public.metric_series(p_metric uuid, p_days int default 90, p_bucket text default 'day')
returns table (bucket timestamptz, first_value numeric, min_value numeric, max_value numeric, last_value numeric, points bigint)
language sql stable security invoker set search_path = '' as $$
  select
    date_trunc(case when p_bucket = 'hour' then 'hour' else 'day' end, p.recorded_at) as bucket,
    (array_agg(p.value order by p.recorded_at asc))[1],
    min(p.value),
    max(p.value),
    (array_agg(p.value order by p.recorded_at desc))[1],
    count(*)
  from public.metric_points p
  where p.metric_id = p_metric
    and p.recorded_at >= now() - make_interval(days => greatest(1, least(p_days, 3650)))
  group by 1
  order by 1;
$$;

revoke execute on function public.record_metric(uuid, text, text, numeric, text, timestamptz, text, text, text) from public, anon;
revoke execute on function public.metric_series(uuid, int, text) from public, anon;
grant execute on function public.record_metric(uuid, text, text, numeric, text, timestamptz, text, text, text) to authenticated;
grant execute on function public.metric_series(uuid, int, text) to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

alter table public.metrics enable row level security;
alter table public.metric_points enable row level security;
alter table public.alert_rules enable row level security;
alter table public.alert_events enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_deliveries enable row level security;

create policy "metrics: members read" on public.metrics
  for select to authenticated using (private.is_org_member(org_id));
create policy "metrics: admins write" on public.metrics
  for insert to authenticated with check (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));
create policy "metrics: admins update" on public.metrics
  for update to authenticated
  using (private.has_org_role(org_id, array['owner','admin']::public.org_role[]))
  with check (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));
create policy "metrics: admins delete" on public.metrics
  for delete to authenticated using (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));

create policy "points: members read" on public.metric_points
  for select to authenticated using (private.is_org_member(org_id));
create policy "points: admins write" on public.metric_points
  for insert to authenticated with check (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));

create policy "rules: members read" on public.alert_rules
  for select to authenticated using (private.is_org_member(org_id));
create policy "rules: members create own" on public.alert_rules
  for insert to authenticated
  with check (
    private.is_org_member(org_id)
    and created_by = (select auth.uid())
    and (recipients = 'me' or private.has_org_role(org_id, array['owner','admin']::public.org_role[]))
  );
create policy "rules: creator or admins update" on public.alert_rules
  for update to authenticated
  using (created_by = (select auth.uid()) or private.has_org_role(org_id, array['owner','admin']::public.org_role[]))
  with check (
    private.is_org_member(org_id)
    and (recipients = 'me' or private.has_org_role(org_id, array['owner','admin']::public.org_role[]))
  );
create policy "rules: creator or admins delete" on public.alert_rules
  for delete to authenticated
  using (created_by = (select auth.uid()) or private.has_org_role(org_id, array['owner','admin']::public.org_role[]));

create policy "events: members read" on public.alert_events
  for select to authenticated using (private.is_org_member(org_id));

create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark own read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- notification_deliveries: no policies, so only the service role (server jobs) can touch it.

-- Live updates for the notification bell (RLS still applies to what each user receives).
alter publication supabase_realtime add table public.notifications;
