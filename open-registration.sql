-- Apply once after migration.sql. Existing workspaces retain their contents.
begin;
create or replace function public.ensure_sanity_workspace()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  subject text;
begin
  if caller is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google' then
    raise insufficient_privilege using message = 'Google sign-in required';
  end if;

  select i.provider_id into subject
  from auth.identities i join auth.users u on u.id=i.user_id
  where i.user_id=caller and i.provider='google'
    and i.identity_data->>'email_verified'='true'
    and u.email_confirmed_at is not null
    and lower(i.identity_data->>'email')=lower(u.email)
  order by i.provider_id limit 1;
  if subject is null then
    raise insufficient_privilege using message = 'Verified Google account required';
  end if;

  insert into sanity_private.members(user_id,google_subject)
  values(caller,subject) on conflict (user_id) do nothing;
  if not sanity_private.allowed() then
    raise insufficient_privilege using message = 'Identity mismatch';
  end if;
  insert into public.sanity_workspaces(owner_id)
  values(caller) on conflict (owner_id) do nothing;
end
$$;
revoke all on function public.ensure_sanity_workspace() from public,anon,authenticated;
grant execute on function public.ensure_sanity_workspace() to authenticated;
notify pgrst,'reload schema';
commit;
