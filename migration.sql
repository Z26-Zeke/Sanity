-- One-time migration. Run separately from account enrollment.
begin;
create schema sanity_private;
revoke all on schema sanity_private from public, anon, authenticated;
create table sanity_private.members (
  user_id uuid primary key references auth.users(id),
  google_subject text unique not null
);
alter table sanity_private.members enable row level security;
revoke all on sanity_private.members from public, anon, authenticated;

create function sanity_private.allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->>'provider' = 'google', false)
    and exists (
      select 1 from sanity_private.members m
      join auth.identities i on i.user_id=m.user_id and i.provider='google'
        and i.provider_id=m.google_subject
      where m.user_id=auth.uid() and i.identity_data->>'email_verified'='true'
    )
$$;
revoke all on function sanity_private.allowed() from public, anon, authenticated;
grant usage on schema sanity_private to authenticated;
grant execute on function sanity_private.allowed() to authenticated;

-- A transactionally consistent graph of domains, goals, projects, tasks and subtasks.
create table public.sanity_workspaces (
  owner_id uuid primary key references sanity_private.members(user_id),
  revision bigint not null default 0 check (revision >= 0),
  items jsonb not null default '[]' check (
    jsonb_typeof(items)='array' and jsonb_array_length(items)<=10000
    and octet_length(items::text)<=1500000
  ),
  change_id uuid,
  updated_at timestamptz not null default now()
);
alter table public.sanity_workspaces enable row level security;
revoke all on public.sanity_workspaces from public, anon, authenticated;
grant select, update(items,revision,change_id) on public.sanity_workspaces to authenticated;
create policy member_workspace on public.sanity_workspaces for all to authenticated
using (owner_id=(select auth.uid()) and (select sanity_private.allowed()))
with check (owner_id=(select auth.uid()) and (select sanity_private.allowed()));

create function sanity_private.check_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.revision <> old.revision+1 or new.change_id is null or new.change_id is not distinct from old.change_id then
    raise exception 'Invalid revision';
  end if;
  new.updated_at=now();
  return new;
end $$;
revoke all on function sanity_private.check_revision() from public, anon, authenticated;
create trigger check_revision before update on public.sanity_workspaces
for each row execute function sanity_private.check_revision();
commit;
