-- CORE migration (industry-neutral).
-- Explicit table privileges, so the core works the same on every Supabase project regardless of
-- its default grants. Row-level security still decides which rows each user can touch.
-- Signed-out visitors (anon) get no table access at all.
-- RULE: every new core or product table must get its grants in its own migration, like these.

revoke all on
  public.profiles, public.organizations, public.memberships, public.invites, public.usage_events,
  public.metrics, public.metric_points, public.alert_rules, public.alert_events,
  public.notifications, public.notification_deliveries
from anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, update, delete on public.organizations to authenticated;       -- created via create_organization()
grant select, update, delete on public.memberships to authenticated;         -- added via create_organization() / accept_invite()
grant select, insert, delete on public.invites to authenticated;
grant select on public.usage_events to authenticated;                        -- written by the server only
grant select, insert, update, delete on public.metrics to authenticated;
grant select, insert on public.metric_points to authenticated;
grant select, insert, update, delete on public.alert_rules to authenticated;
grant select on public.alert_events to authenticated;                        -- written by the alerts engine
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
-- notification_deliveries: service role only.

grant all on
  public.profiles, public.organizations, public.memberships, public.invites, public.usage_events,
  public.metrics, public.metric_points, public.alert_rules, public.alert_events,
  public.notifications, public.notification_deliveries
to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;
grant usage on schema public to authenticated, service_role;
grant execute on function
  public.create_organization(text, text), public.accept_invite(uuid),
  public.record_metric(uuid, text, text, numeric, text, timestamptz, text, text, text),
  public.metric_series(uuid, int, text)
to service_role;
