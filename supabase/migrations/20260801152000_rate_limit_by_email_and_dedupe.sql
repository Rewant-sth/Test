-- The first version counted only the sender's IP hash, which one address defeated by
-- moving between networks: 18 messages arrived from a single email across four IPs in
-- eighty seconds, each IP starting with a fresh allowance. Every one of those also sent
-- an auto-reply, so an unmetered address turns this form into a way to mail somebody
-- eighteen times.
--
-- Three dimensions now, because each catches what the others miss:
--   by email   — follows a sender across networks
--   by IP      — catches one machine cycling through addresses
--   site-wide  — catches a spread-out flood that trips neither of the above
--
-- The per-IP allowance is raised to 10: mobile networks in Nepal put many people behind
-- one address, so a tight IP limit turns into a limit on a whole carrier.

create index if not exists contact_messages_email_recent_idx
  on public.contact_messages (lower(email), created_at desc);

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
