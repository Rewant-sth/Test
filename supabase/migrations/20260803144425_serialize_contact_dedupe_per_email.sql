-- The duplicate and rate-limit checks are read-then-write: every branch counts rows, then
-- inserts. Under READ COMMITTED two submissions racing each other both run their counts
-- before either commits, so both see nothing and both insert. A double-click was supposed
-- to be caught by the 10-minute duplicate check and instead produced two rows, two inbox
-- copies and two auto-replies — the same amplification the per-email limit was added for.
--
-- An advisory lock keyed on the address serialises submissions from one sender for the
-- length of the transaction, so the second call reads what the first committed. It is
-- keyed per email rather than taken globally so unrelated senders never queue behind each
-- other. Nothing else in the schema takes this lock, so there is no ordering to deadlock
-- against, and an xact lock is released on commit or rollback without explicit cleanup.
create or replace function public.record_contact_message(
  p_email text,
  p_message text,
  p_sender_hash text
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_email text := btrim(coalesce(p_email, ''));
  v_message text := btrim(coalesce(p_message, ''));
  from_email integer;
  from_sender integer;
  site_wide integer;
  duplicate integer;
begin
  if p_sender_hash is null or length(p_sender_hash) < 16 then
    raise exception 'A sender fingerprint is required';
  end if;
  if length(v_email) = 0 or length(v_message) = 0 then
    raise exception 'Email and message are both required';
  end if;
  if length(v_email) > 200 or length(v_message) > 1000 then
    raise exception 'Submission is too long';
  end if;

  -- Everything below counts rows and then inserts, so it has to be one sender at a time.
  perform pg_advisory_xact_lock(hashtext(lower(v_email)));

  -- Same text from the same address twice running is a double-click or a bot, and either
  -- way the second copy is worth nothing to whoever reads the inbox.
  select count(*) into duplicate
  from public.contact_messages
  where lower(email) = lower(v_email)
    and message = v_message
    and created_at > now() - interval '10 minutes';
  if duplicate > 0 then
    return false;
  end if;

  select count(*) into from_email
  from public.contact_messages
  where lower(email) = lower(v_email) and created_at > now() - interval '1 hour';
  if from_email >= 3 then
    return false;
  end if;

  select count(*) into from_sender
  from public.contact_messages
  where sender_hash = p_sender_hash and created_at > now() - interval '1 hour';
  if from_sender >= 10 then
    return false;
  end if;

  select count(*) into site_wide
  from public.contact_messages
  where created_at > now() - interval '1 minute';
  if site_wide >= 20 then
    return false;
  end if;

  insert into public.contact_messages (email, message, sender_hash)
  values (v_email, v_message, p_sender_hash);

  return true;
end;
$function$;

revoke all on function public.record_contact_message(text, text, text) from public;
grant execute on function public.record_contact_message(text, text, text) to anon, authenticated;
