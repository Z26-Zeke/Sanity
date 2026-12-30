-- Apply before deploying profile settings. Existing owner-only RLS and revision checks apply.
begin;
alter table public.sanity_workspaces
  add column if not exists profile jsonb not null default '{}'::jsonb
  check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 100000);
grant update(profile) on public.sanity_workspaces to authenticated;
notify pgrst, 'reload schema';
commit;
