-- Every contact submission is recorded before it is emailed. Two reasons: the message
-- survives even if Resend is down, and the row itself is what the rate limit counts.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  message text not null,
  -- SHA-256 of the client IP plus a salt. A raw IP is personal data we have no use for;
  -- a hash still buckets repeat senders.
  sender_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_sender_recent_idx
  on public.contact_messages (sender_hash, created_at desc);
create index if not exists contact_messages_recent_idx
  on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

-- Read is admin-only, and there is deliberately no insert policy: the SECURITY DEFINER
-- function below is the only way a row is ever written, so the limit cannot be bypassed
-- by calling the table directly.
drop policy if exists "Admins can read contact messages" on public.contact_messages;
create policy "Admins can read contact messages"
  on public.contact_messages for select
  using (public.is_admin());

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
  from_sender integer;
  site_wide integer;
begin
  if p_sender_hash is null or length(p_sender_hash) < 16 then
    raise exception 'A sender fingerprint is required';
  end if;
  if length(btrim(coalesce(p_email, ''))) = 0 or length(btrim(coalesce(p_message, ''))) = 0 then
    raise exception 'Email and message are both required';
  end if;
  if length(p_email) > 200 or length(p_message) > 1000 then
    raise exception 'Submission is too long';
  end if;

  -- Per sender: enough for a genuine follow-up, not enough to flood the inbox.
  select count(*) into from_sender
  from public.contact_messages
  where sender_hash = p_sender_hash and created_at > now() - interval '1 hour';
  if from_sender >= 5 then
    return false;
  end if;

  -- Site-wide brake, so a botnet spreading across addresses still cannot fill the inbox.
  select count(*) into site_wide
  from public.contact_messages
  where created_at > now() - interval '1 minute';
  if site_wide >= 20 then
    return false;
  end if;

  insert into public.contact_messages (email, message, sender_hash)
  values (btrim(p_email), btrim(p_message), p_sender_hash);

  return true;
end;
$function$;

revoke all on function public.record_contact_message(text, text, text) from public;
grant execute on function public.record_contact_message(text, text, text) to anon, authenticated;
