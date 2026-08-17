-- The confirmation mail is sent inline by registerForEvent() and its failure is swallowed,
-- because the row is already committed and a Resend outage must not read to the visitor as
-- a failed registration. Until now that meant a swallowed failure was final: nothing
-- recorded that the address had been missed, so nobody could ever be re-sent to.
--
-- Same shape as review_email_sent_at: stamped only on a successful send, so anything left
-- null is a miss the nightly cron picks up.

alter table public.event_registrations add column confirmation_email_sent_at timestamptz;

-- Partial, like the review index: the sweep only ever asks for the unstamped rows, which
-- is a handful against a table that is almost entirely stamped.
create index event_registrations_confirmation_pending_idx
  on public.event_registrations (event_id)
  where confirmation_email_sent_at is null;

-- The inline send runs as the registrant, who holds no UPDATE policy on this table — the
-- attendance and payment columns next to it are the admin's alone. Rather than hand the
-- registration path a service-role key just to write one timestamp, stamping is a definer
-- function narrow enough to be safe: it writes one column, only on the caller's own row,
-- and only while that column is still null, so it cannot be replayed to move the stamp.
create or replace function public.mark_registration_confirmation_sent(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  update public.event_registrations
    set confirmation_email_sent_at = now()
    where id = p_registration_id
      and user_id = (select auth.uid())
      and confirmation_email_sent_at is null;
end;
$function$;

revoke execute on function public.mark_registration_confirmation_sent(uuid) from public, anon;

-- Existing registrations are stamped with their own created_at rather than left null.
-- These were mailed by the inline send at the time; leaving them null would hand the first
-- sweep every past registrant to re-mail, which is worse than the gap being closed late.
update public.event_registrations
  set confirmation_email_sent_at = created_at
  where confirmation_email_sent_at is null;
