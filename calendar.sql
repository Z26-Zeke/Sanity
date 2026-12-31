-- Sanity - Google Calendar sync. Requires Supabase Vault and the existing Sanity tables.
begin;
create table sanity_private.calendar_accounts(
  owner_id uuid primary key references sanity_private.members(user_id),
  secret_id uuid,
  zone text not null,
  links jsonb not null default '{}',
  lease uuid,
  lease_until timestamptz,
  next_run timestamptz default now(),
  ticket uuid,
  synced_at timestamptz,
  notice text
);
alter table sanity_private.calendar_accounts enable row level security;
revoke all on sanity_private.calendar_accounts from public,anon,authenticated;

-- Changes wake the worker on the next scheduled run, even if the browser closes.
create function sanity_private.wake_calendar() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update sanity_private.calendar_accounts set next_run=now()
    where owner_id=new.owner_id and secret_id is not null and next_run is not null;
  return new;
end $$;
revoke all on function sanity_private.wake_calendar() from public,anon,authenticated;
create trigger calendar_changed after update of items on public.sanity_workspaces
for each row execute function sanity_private.wake_calendar();

-- No secrets, calendar data or user IDs are returned to the browser.
create function public.calendar_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('connected',secret_id is not null,'last',synced_at,'notice',notice,'running',coalesce(lease_until>now(),false))
 from sanity_private.calendar_accounts where owner_id=auth.uid()
 and (auth.jwt()->>'client_id') is null and sanity_private.allowed()
$$;
revoke all on function public.calendar_status() from public,anon,authenticated;
grant execute on function public.calendar_status() to authenticated;

-- Only the Edge Function can lease a workspace and retrieve its Google credential.
create function public.calendar_job(action text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  who uuid:=(payload->>'owner')::uuid;
  acc sanity_private.calendar_accounts%rowtype;
  w public.sanity_workspaces%rowtype;
  nonce uuid:=gen_random_uuid();
  token text;
  credential uuid;
begin
  if action='scheduled' then
    select owner_id into strict who from sanity_private.calendar_accounts where ticket=(payload->>'ticket')::uuid;
  end if;
  if who is null then raise insufficient_privilege; end if;
  -- Lock in workspace-first order, matching the update trigger.
  if action='finish' then
    select * into strict w from public.sanity_workspaces where owner_id=who for update;
  end if;
  if action='connect' then
    perform 1 from sanity_private.members where user_id=who and google_subject=payload->>'subject' for update;
    if not found or coalesce(length(payload->>'refresh'),0)<10 then raise insufficient_privilege; end if;
    insert into sanity_private.calendar_accounts(owner_id,zone) values(who,payload->>'zone') on conflict do nothing;
  end if;
  select * into acc from sanity_private.calendar_accounts where owner_id=who for update;
  if not found then return null; end if;
  if action='connect' then
    credential:=vault.create_secret(payload->>'refresh');
    update sanity_private.calendar_accounts set secret_id=credential,zone=payload->>'zone',next_run=now(),notice=null,lease=null,lease_until=null,ticket=null where owner_id=who;
    delete from vault.secrets where id=acc.secret_id;
    return 'true'::jsonb;
  elsif action='disconnect' then
    update sanity_private.calendar_accounts set secret_id=null,lease=null,ticket=null,lease_until=null,next_run=null,notice=null where owner_id=who;
    delete from vault.secrets where id=acc.secret_id;
    return 'true'::jsonb;
  elsif action in ('scheduled','start') then
    if action='scheduled' and acc.ticket is distinct from (payload->>'ticket')::uuid then raise insufficient_privilege; end if;
    if acc.secret_id is null or acc.lease_until>now() or acc.next_run is null then return null; end if;
    select decrypted_secret into strict token from vault.decrypted_secrets where id=acc.secret_id;
    select * into strict w from public.sanity_workspaces where owner_id=who;
    update sanity_private.calendar_accounts set lease=nonce,lease_until=now()+interval '2 minutes',ticket=null where owner_id=who;
    return jsonb_build_object('owner',who,'lease',nonce,'refresh',token,'zone',acc.zone,'links',acc.links,'items',w.items,'revision',w.revision);
  end if;
  if acc.lease is null or acc.lease is distinct from (payload->>'lease')::uuid then return null; end if;
  if action='finish' and w.revision=(payload->>'revision')::bigint then
    if w.items is distinct from payload->'items' then
      update public.sanity_workspaces set items=payload->'items',revision=revision+1,change_id=nonce where owner_id=who;
    end if;
    update sanity_private.calendar_accounts set links=payload->'links',lease=null,lease_until=null,synced_at=now(),notice=payload->>'notice',
      next_run=case when payload->>'more'='true' then now() else now()+interval '4 minutes' end where owner_id=who;
    return 'true'::jsonb;
  end if;
  update sanity_private.calendar_accounts set lease=null,lease_until=null,
    next_run=case when action='reauthorize' then null when action='finish' then now() else now()+interval '2 minutes' end,
    notice=case when action='finish' then 'New edits detected. Retrying.' else payload->>'notice' end where owner_id=who;
  return 'false'::jsonb;
end $$;
revoke all on function public.calendar_job(text,jsonb) from public,anon,authenticated;
grant execute on function public.calendar_job(text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
