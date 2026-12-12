-- CORE migration (industry-neutral). Apply to every product's Supabase project.
-- Core foundation: profiles, organizations, memberships, invites, usage_events

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.org_role as enum ('owner', 'admin', 'member');

-- Profiles -------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Organizations ----------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 48),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_id_idx on public.memberships (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(email)),
  role public.org_role not null default 'member' check (role <> 'owner'),
  token uuid not null unique default gen_random_uuid(),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz
);
create index invites_org_id_idx on public.invites (org_id);
create index invites_email_idx on public.invites (email);
create unique index invites_one_open_per_email on public.invites (org_id, email) where accepted_at is null;

-- Usage metering (written by the server with the service role) ----------
create table public.usage_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  event_type text not null,          -- e.g. 'agent.message', 'agent.voice_minutes', 'api.call'
  quantity numeric not null default 1,
  unit text not null default 'count', -- e.g. 'tokens', 'seconds', 'count'
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index usage_events_org_created_idx on public.usage_events (org_id, created_at desc);
create index usage_events_user_id_idx on public.usage_events (user_id);

-- Helpers (private schema, not exposed through the API) ------------------
create or replace function private.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_org_role(p_org uuid, p_roles public.org_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.role = any (p_roles)
  );
$$;

create or replace function private.shares_org_with(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a
    join public.memberships b on a.org_id = b.org_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  );
$$;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger organizations_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();

-- Create a profile for every new auth user
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- RPCs the app calls ------------------------------------------------------
-- Create an organization and make the caller its owner, in one step.
create or replace function public.create_organization(p_name text, p_slug text)
returns public.organizations language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_org public.organizations;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  insert into public.organizations (name, slug, created_by)
  values (p_name, lower(p_slug), v_uid)
  returning * into v_org;
  insert into public.memberships (org_id, user_id, role) values (v_org.id, v_uid, 'owner');
  return v_org;
end;
$$;

-- Accept an invite addressed to the signed-in user's email.
create or replace function public.accept_invite(p_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower((select auth.jwt()) ->> 'email');
  v_inv public.invites;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_inv from public.invites
  where token = p_token and accepted_at is null and expires_at > now()
  for update;
  if not found then
    raise exception 'invite not found or expired' using errcode = 'P0002';
  end if;
  if v_inv.email <> v_email then
    raise exception 'invite was sent to a different email' using errcode = '42501';
  end if;
  insert into public.memberships (org_id, user_id, role)
  values (v_inv.org_id, v_uid, v_inv.role)
  on conflict (org_id, user_id) do nothing;
  update public.invites set accepted_at = now() where id = v_inv.id;
  return v_inv.org_id;
end;
$$;

revoke execute on function public.create_organization(text, text) from public, anon;
revoke execute on function public.accept_invite(uuid) from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;
grant execute on function public.accept_invite(uuid) to authenticated;

-- Row-level security -----------------------------------------------------
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.usage_events enable row level security;

-- profiles
create policy "profiles: read self or teammates" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_org_with(id));
create policy "profiles: update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- organizations (created via create_organization)
create policy "orgs: members read" on public.organizations
  for select to authenticated using (private.is_org_member(id));
create policy "orgs: owners/admins update" on public.organizations
  for update to authenticated
  using (private.has_org_role(id, array['owner','admin']::public.org_role[]))
  with check (private.has_org_role(id, array['owner','admin']::public.org_role[]));
create policy "orgs: owners delete" on public.organizations
  for delete to authenticated using (private.has_org_role(id, array['owner']::public.org_role[]));

-- memberships (added via create_organization / accept_invite)
create policy "memberships: members read" on public.memberships
  for select to authenticated using (private.is_org_member(org_id));
create policy "memberships: owners change roles" on public.memberships
  for update to authenticated
  using (private.has_org_role(org_id, array['owner']::public.org_role[]))
  with check (private.has_org_role(org_id, array['owner']::public.org_role[]));
create policy "memberships: admins remove members, anyone leaves" on public.memberships
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or (private.has_org_role(org_id, array['owner']::public.org_role[]))
    or (private.has_org_role(org_id, array['admin']::public.org_role[]) and role = 'member')
  );

-- invites
create policy "invites: admins read, invitee reads own" on public.invites
  for select to authenticated
  using (
    private.has_org_role(org_id, array['owner','admin']::public.org_role[])
    or email = lower((select auth.jwt()) ->> 'email')
  );
create policy "invites: admins create" on public.invites
  for insert to authenticated
  with check (
    private.has_org_role(org_id, array['owner','admin']::public.org_role[])
    and invited_by = (select auth.uid())
  );
create policy "invites: admins revoke" on public.invites
  for delete to authenticated
  using (private.has_org_role(org_id, array['owner','admin']::public.org_role[]));

-- usage_events: members can read their org's usage; only the server (service role) writes
create policy "usage: members read" on public.usage_events
  for select to authenticated using (private.is_org_member(org_id));
