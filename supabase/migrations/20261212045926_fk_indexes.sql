-- CORE migration (industry-neutral).
create index invites_invited_by_idx on public.invites (invited_by);
create index organizations_created_by_idx on public.organizations (created_by);
