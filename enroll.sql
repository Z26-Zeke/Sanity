-- After the owner's first Google login, review the verified email in Auth > Users.
-- Replace the placeholder ONLY in the dashboard SQL editor with that user's UUID.
do $$
declare
  chosen uuid := 'PASTE_VERIFIED_OWNER_UUID_HERE';
begin
  if exists (select 1 from sanity_private.members) then
    raise exception 'An owner is already enrolled';
  end if;
  insert into sanity_private.members(user_id,google_subject)
  select u.id,i.provider_id from auth.users u
    join auth.identities i on i.user_id=u.id
    where u.id=chosen and u.email_confirmed_at is not null
      and i.provider='google' and i.identity_data->>'email_verified'='true'
      and lower(i.identity_data->>'email')=lower(u.email);
  if not found then raise exception 'Verified Google identity required'; end if;
  insert into public.sanity_workspaces(owner_id) values(chosen);
end $$;
