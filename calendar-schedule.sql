-- Sanity - Calendar scheduler. Run after deploying the calendar-sync function.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('sanity-calendar-sync','* * * * *',$job$
with due as (
 select owner_id from sanity_private.calendar_accounts
 where secret_id is not null and next_run<=now() and (lease_until is null or lease_until<now())
 order by next_run limit 25 for update skip locked
), pending as (
 update sanity_private.calendar_accounts c set ticket=gen_random_uuid(),next_run=now()+interval '2 minutes'
 from due where c.owner_id=due.owner_id returning c.ticket
)
select net.http_post(
 url:='https://dhpxhsxaabbxfdboinjj.supabase.co/functions/v1/calendar-sync',
 headers:='{"Content-Type":"application/json"}'::jsonb,
 body:=jsonb_build_object('ticket',ticket),timeout_milliseconds:=95000
) from pending;
$job$);
