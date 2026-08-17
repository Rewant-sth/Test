-- Registration now sends mail, so a registration has to carry an address, and the
-- follow-up review request has to know who it has already been sent to.

alter table public.event_registrations add column email text;
alter table public.event_registrations add column review_email_sent_at timestamptz;

-- Tracked per registration rather than per event: a partial send failure then retries
-- only the addresses it missed, instead of re-mailing everyone or nobody.
create index event_registrations_review_pending_idx
  on public.event_registrations (event_id)
  where review_email_sent_at is null;

-- The address is taken from auth.users, never from the request. The insert policy only
-- proves the row belongs to the caller — without this a crafted client could register
-- itself with somebody else's address and use the confirmation mail to send to it.
create or replace function public.event_registrations_set_email()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  select u.email into new.email from auth.users u where u.id = new.user_id;
  return new;
end;
$function$;

-- Runs after event_registrations_check_before_insert(): triggers on the same event fire
-- in name order, and 'c' sorts before 'f'.
create trigger event_registrations_fill_email
  before insert on public.event_registrations
  for each row execute function public.event_registrations_set_email();

revoke all on function public.event_registrations_set_email() from public, anon, authenticated;

-- Backfill the registrations that predate the column.
update public.event_registrations r
  set email = u.email
  from auth.users u
  where u.id = r.user_id and r.email is null;
