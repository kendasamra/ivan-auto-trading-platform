-- CORE migration (industry-neutral).
-- Sign-up policy: public sign-up, or invite-only. Enforced inside the database, so no client
-- (including direct API calls with the publishable key) can create an account the policy forbids.

create table private.app_config (
  id boolean primary key default true check (id),
  public_signup boolean not null default true
);
insert into private.app_config (id, public_signup) values (true, true);

-- Emails always allowed to create an account (e.g. the first owners of an invite-only product).
create table private.signup_allowlist (
  email text primary key check (email = lower(email)),
  note text,
  created_at timestamptz not null default now()
);

revoke all on private.app_config, private.signup_allowlist from public, anon, authenticated;

create or replace function private.enforce_signup_policy()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(coalesce(new.email, ''));
begin
  if (select public_signup from private.app_config where id) then
    return new;
  end if;
  if exists (select 1 from private.signup_allowlist where email = v_email) then
    return new;
  end if;
  if exists (
    select 1 from public.invites
    where email = v_email and accepted_at is null and expires_at > now()
  ) then
    return new;
  end if;
  raise exception 'signup_not_allowed: this workspace is invite-only' using errcode = '42501';
end;
$$;

create trigger before_auth_user_created before insert on auth.users
  for each row execute function private.enforce_signup_policy();

-- Usage (run in the SQL editor or a product migration):
--   update private.app_config set public_signup = false where id;            -- invite-only
--   insert into private.signup_allowlist (email, note) values ('owner@example.com', 'first owner');
