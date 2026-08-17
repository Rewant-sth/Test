-- Per-user limits on the three paths that let a signed-in account write in a loop.
--
-- Same shape as record_contact_message(): take an advisory lock keyed on the subject, then
-- count, then let the write proceed. The lock is the part that matters — every check here
-- is read-then-write, and under READ COMMITTED two requests racing each other both count
-- before either commits, so both pass. Keyed per user so unrelated people never queue
-- behind each other, and xact locks release on commit or rollback with no cleanup.
--
-- The ceilings are deliberately generous. These exist to stop a loop, not to police
-- ordinary use: this event took 178 registrations in about a day, and a launch rush must
-- never be turned away.

-- Registration is the expensive one: each success sends mail through Resend, so an
-- unbounded loop is somebody else's bill. Folded into the existing gatekeeper rather than
-- added as a second trigger, so the whole "may this row exist" decision stays in one place
-- and raises messages written for a person to read.
create or replace function public.event_registrations_before_insert()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  e record;
  recent integer;
begin
  -- Serialise this user's registrations before counting them. hashtext is stable enough
  -- for a lock key; a collision only means two unrelated users briefly share a queue.
  perform pg_advisory_xact_lock(hashtext('event_registration:' || new.user_id::text));

  select count(*) into recent
  from public.event_registrations
  where user_id = new.user_id and created_at > now() - interval '1 hour';

  if recent >= 10 then
    raise exception 'You have registered for several events just now. Please try again in a little while.';
  end if;

  select status, starts_at, registration_opens_at, registration_closes_at, capacity, registration_count
    into e
  from public.events
  where id = new.event_id
  for update;

  if not found then
    raise exception 'Event not found';
  end if;
  if e.status <> 'published' then
    raise exception 'Registration is not open for this event';
  end if;
  if e.registration_opens_at is not null and now() < e.registration_opens_at then
    raise exception 'Registration has not opened yet';
  end if;
  if coalesce(e.registration_closes_at, e.starts_at) < now() then
    raise exception 'Registration for this event has closed';
  end if;
  if e.capacity is not null and e.registration_count >= e.capacity then
    raise exception 'This event is full';
  end if;

  return new;
end;
$function$;

revoke all on function public.event_registrations_before_insert() from public, anon, authenticated;


-- Starring is staff-only and cheap, so this is insurance rather than a fix. The ceiling is
-- per minute because starring is bursty by nature: somebody working through a list of
-- questions before an event will star a dozen in a row, and that is the intended use.
create or replace function public.event_question_stars_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  recent integer;
begin
  perform pg_advisory_xact_lock(hashtext('question_star:' || coalesce(new.starred_by::text, '')));

  select count(*) into recent
  from public.event_question_stars
  where starred_by = new.starred_by and created_at > now() - interval '1 minute';

  if recent >= 60 then
    raise exception 'Too many stars at once. Please try again in a moment.';
  end if;

  return new;
end;
$function$;

-- Runs after event_question_stars_fill_event(): triggers on the same event fire in name
-- order, and 'f' sorts before 'r'. starred_by is a column default, so it is already
-- populated by the time either of them runs.
create trigger event_question_stars_rate_limit
  before insert on public.event_question_stars
  for each row execute function public.event_question_stars_rate_limit();

revoke all on function public.event_question_stars_rate_limit() from public, anon, authenticated;


-- Feedback is already one row per person per event by unique constraint, so the only loop
-- available is across many events. Five an hour is far past what a real attendee does.
create or replace function public.event_feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  recent integer;
begin
  perform pg_advisory_xact_lock(hashtext('event_feedback:' || new.user_id::text));

  select count(*) into recent
  from public.event_feedback
  where user_id = new.user_id and created_at > now() - interval '1 hour';

  if recent >= 5 then
    raise exception 'You have left several reviews just now. Please try again in a little while.';
  end if;

  return new;
end;
$function$;

create trigger event_feedback_rate_limit
  before insert on public.event_feedback
  for each row execute function public.event_feedback_rate_limit();

revoke all on function public.event_feedback_rate_limit() from public, anon, authenticated;
