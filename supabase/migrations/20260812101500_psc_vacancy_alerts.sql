-- Vacancy alerts: a local mirror of the Public Service Commission's advertisement notices,
-- and the confirmed opt-in list they are mailed to.
--
-- Two tables rather than one because they fail independently. Ingestion runs every hour and
-- must keep working whether or not anyone is subscribed; delivery has to survive Resend
-- being down without re-sending what already arrived.

-- ---------------------------------------------------------------------------------------
-- The mirror
-- ---------------------------------------------------------------------------------------

-- One row per notice on psc.gov.np. `psc_id` is upstream's own primary key and the only
-- thing here that is stable across re-fetches — titles get corrected in place and the slug
-- is regenerated, so neither can carry the dedupe.
create table if not exists public.psc_notices (
  id uuid primary key default gen_random_uuid(),
  psc_id integer not null unique,
  title text not null,
  title_np text,
  slug text,
  -- Gregorian, from upstream's `upload_date`. Indexed and sorted on: Bikram Sambat sorts
  -- correctly as a zero-padded string too, but only within an era, and date arithmetic on
  -- it in Postgres is not a thing.
  upload_date date,
  -- Bikram Sambat, from upstream's `upload_date_bs`, e.g. '2083-01-03'. Stored as text and
  -- never converted: it is what the commission published, and a round trip through a BS
  -- conversion library is a chance to be off by a day for no gain.
  upload_date_bs text,
  file_url text,
  file_name text,
  -- When this row was first written. The watermark every subscriber's cursor is compared
  -- against, so it is what decides who gets told about what. Distinct from upload_date:
  -- a notice dated last week that appears today is new to us, and new to subscribers.
  discovered_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists psc_notices_discovered_idx
  on public.psc_notices (discovered_at desc);
create index if not exists psc_notices_upload_date_idx
  on public.psc_notices (upload_date desc nulls last);

alter table public.psc_notices enable row level security;

-- Public read: these are public government notices, and the site lists them. Writes have no
-- policy at all, so only the service-role cron can insert.
drop policy if exists "Anyone can read PSC notices" on public.psc_notices;
create policy "Anyone can read PSC notices"
  on public.psc_notices for select
  using (true);

-- ---------------------------------------------------------------------------------------
-- The list
-- ---------------------------------------------------------------------------------------

create table if not exists public.vacancy_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  -- Confirmed opt-in. Null means the address asked to subscribe but never clicked the
  -- link, and nothing is ever mailed to it except that one confirmation. This is the
  -- difference between a mailing list and a way for anyone to sign up a stranger.
  confirmed_at timestamptz,
  -- Single secret per subscriber, used for both the confirm link and the unsubscribe link.
  -- Two tokens would mean two chances to leak one; the capability is the same either way.
  token text not null unique,
  -- Delivery cursor: the discovered_at of the newest notice this address has been mailed.
  -- Advanced only after Resend accepts the message, so a failed send is simply retried on
  -- the next run. Set at confirmation time, which is what stops a new subscriber from
  -- receiving the entire back catalogue as their welcome mail.
  notified_through timestamptz,
  -- Salted hash of the subscribing IP, same construction as contact_messages. Counted by
  -- the rate limit below; never a raw IP.
  sender_hash text,
  created_at timestamptz not null default now()
);

-- Case-insensitive uniqueness. Addresses are stored as typed for display, but nobody gets
-- two subscriptions by capitalising differently.
create unique index if not exists vacancy_subscribers_email_key
  on public.vacancy_subscribers (lower(email));
create index if not exists vacancy_subscribers_pending_idx
  on public.vacancy_subscribers (confirmed_at, notified_through)
  where confirmed_at is not null;
create index if not exists vacancy_subscribers_sender_recent_idx
  on public.vacancy_subscribers (sender_hash, created_at desc);

alter table public.vacancy_subscribers enable row level security;

-- Admin-only read, and deliberately no insert/update/delete policy: every write goes
-- through the SECURITY DEFINER functions below, so the rate limit cannot be bypassed and
-- the token cannot be chosen by the caller.
drop policy if exists "Admins can read vacancy subscribers" on public.vacancy_subscribers;
create policy "Admins can read vacancy subscribers"
  on public.vacancy_subscribers for select
  using (public.is_admin());

-- ---------------------------------------------------------------------------------------
-- Subscription
-- ---------------------------------------------------------------------------------------

-- Returns jsonb rather than a boolean because the caller has to send different mail for
-- each outcome — a fresh confirmation, a repeat of one that was never clicked, or nothing
-- at all for an address already on the list.
--
--   {"status": "created" | "resent",    "token": "..."}   -> send the confirmation
--   {"status": "already"}                                 -> say nothing, it is subscribed
--   {"status": "limited"}                                 -> rate limited
create or replace function public.record_vacancy_subscription(
  p_email text,
  p_sender_hash text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  normalized text;
  existing public.vacancy_subscribers%rowtype;
  fresh_token text;
  from_sender integer;
  site_wide integer;
begin
  normalized := btrim(coalesce(p_email, ''));
  if length(normalized) = 0 or length(normalized) > 200 then
    raise exception 'A valid email address is required';
  end if;
  if p_sender_hash is null or length(p_sender_hash) < 16 then
    raise exception 'A sender fingerprint is required';
  end if;

  -- Checked before the existing-subscriber lookup, so the endpoint cannot be used to test
  -- whether an address is on the list any faster than it can be used to subscribe one.
  select count(*) into from_sender
  from public.vacancy_subscribers
  where sender_hash = p_sender_hash and created_at > now() - interval '1 hour';
  if from_sender >= 5 then
    return jsonb_build_object('status', 'limited');
  end if;

  select count(*) into site_wide
  from public.vacancy_subscribers
  where created_at > now() - interval '1 minute';
  if site_wide >= 20 then
    return jsonb_build_object('status', 'limited');
  end if;

  select * into existing
  from public.vacancy_subscribers
  where lower(email) = lower(normalized);

  if found then
    if existing.confirmed_at is not null then
      return jsonb_build_object('status', 'already');
    end if;
    -- Unconfirmed: hand back the same token rather than minting a new one, so a
    -- confirmation link from an earlier attempt still sitting in the inbox keeps working.
    return jsonb_build_object('status', 'resent', 'token', existing.token);
  end if;

  -- Two UUIDs concatenated: 64 hex characters and ~244 bits of randomness, without
  -- depending on pgcrypto being installed in a particular schema.
  fresh_token := replace(gen_random_uuid()::text, '-', '') ||
                 replace(gen_random_uuid()::text, '-', '');

  insert into public.vacancy_subscribers (email, token, sender_hash)
  values (normalized, fresh_token, p_sender_hash);

  return jsonb_build_object('status', 'created', 'token', fresh_token);
end;
$function$;

revoke all on function public.record_vacancy_subscription(text, text) from public;
grant execute on function public.record_vacancy_subscription(text, text) to anon, authenticated;

-- Idempotent: clicking a confirmation link twice is a normal thing for a mail client to do
-- (prefetchers, "open in browser"), and the second click must not reset the cursor and
-- replay notices the first click already qualified them for.
create or replace function public.confirm_vacancy_subscription(p_token text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.vacancy_subscribers%rowtype;
begin
  if p_token is null or length(p_token) <> 64 then
    return false;
  end if;

  select * into target
  from public.vacancy_subscribers
  where token = p_token;

  if not found then
    return false;
  end if;

  if target.confirmed_at is not null then
    return true;
  end if;

  -- notified_through starts at the confirmation moment. Everything already in the mirror
  -- is older than that, so the first alert this address receives is the first notice
  -- published after they joined.
  update public.vacancy_subscribers
  set confirmed_at = now(),
      notified_through = now()
  where id = target.id;

  return true;
end;
$function$;

revoke all on function public.confirm_vacancy_subscription(text) from public;
grant execute on function public.confirm_vacancy_subscription(text) to anon, authenticated;

-- Hard delete rather than a flag. There is nothing here worth keeping about someone who
-- left, and a deleted row lets the same address subscribe again cleanly later.
create or replace function public.unsubscribe_vacancy(p_token text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if p_token is null or length(p_token) <> 64 then
    return true;
  end if;

  delete from public.vacancy_subscribers where token = p_token;

  -- Always true, including for a token that matched nothing. The address is not receiving
  -- alerts either way, and reporting "no such subscription" would tell anyone probing
  -- tokens which ones are live.
  return true;
end;
$function$;

revoke all on function public.unsubscribe_vacancy(text) from public;
grant execute on function public.unsubscribe_vacancy(text) to anon, authenticated;
