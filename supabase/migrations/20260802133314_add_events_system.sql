-- Events: admin-run programmes (mock tests, webinars, workshops) that signed-in users
-- register for and review once the event is over.
--
-- Three tables. `events` is the admin-owned record and also carries the denormalised
-- counters the public pages read (participant count, review count, rating sum) so a
-- visitor never needs to see the registration or feedback rows themselves.
-- `event_registrations` is private to its owner plus admins. `event_feedback` is public
-- once written, but only an admin can hide a review.

create type public.event_status as enum ('draft', 'published', 'cancelled');
create type public.event_attendance as enum ('registered', 'attended', 'no_show');
create type public.event_payment_status as enum ('unpaid', 'paid', 'waived');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  slug text not null unique,
  -- Short line for cards and share previews; `description` is the long body.
  summary text check (summary is null or char_length(summary) <= 300),
  description text,
  poster_url text,
  venue text,
  online_url text,
  is_online boolean not null default false,
  starts_at timestamptz not null,
  ends_at timestamptz,
  registration_opens_at timestamptz,
  -- Null means "until the event starts" — see event_registrations_before_insert().
  registration_closes_at timestamptz,
  capacity integer check (capacity is null or capacity > 0),
  -- Display only: there is no payment gateway, so an admin confirms payment by hand
  -- on the registration row. Null or 0 means free.
  price numeric(10, 2) check (price is null or price >= 0),
  payment_instructions text,
  exam_category_id uuid references public.exam_categories(id) on delete set null,
  host_author_id uuid references public.authors(id) on delete set null,
  status public.event_status not null default 'draft',
  is_featured boolean not null default false,
  registration_count integer not null default 0,
  feedback_count integer not null default 0,
  rating_sum integer not null default 0,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create index events_starts_at_idx on public.events (starts_at desc);
create index events_status_starts_at_idx on public.events (status, starts_at desc);
create index events_exam_category_idx on public.events (exam_category_id);
create index events_host_author_idx on public.events (host_author_id);
create index events_created_by_idx on public.events (created_by);
-- Serves the single query the landing page runs for its highlight slot.
create index events_featured_idx on public.events (starts_at) where is_featured;

alter table public.events enable row level security;

-- Cancelled events stay visible: someone who registered needs to be able to find out.
-- Drafts are the admin's workspace.
create policy "Published events are viewable by everyone"
  on public.events for select
  to authenticated, anon
  using (status <> 'draft' or public.is_admin());

create policy "Only admins can insert events"
  on public.events for insert
  to authenticated
  with check (public.is_admin());

create policy "Only admins can update events"
  on public.events for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins can delete events"
  on public.events for delete
  to authenticated
  using (public.is_admin());


create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- Captured per registration rather than read off the profile: the name on the
  -- attendance sheet is the one the participant typed, and a later profile rename
  -- should not rewrite history.
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text check (phone is null or char_length(phone) <= 30),
  note text check (note is null or char_length(note) <= 500),
  attendance public.event_attendance not null default 'registered',
  payment_status public.event_payment_status not null default 'unpaid',
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index event_registrations_event_idx on public.event_registrations (event_id, created_at desc);
create index event_registrations_user_idx on public.event_registrations (user_id);

alter table public.event_registrations enable row level security;

-- Nobody can enumerate the attendee list; the public number lives in events.registration_count.
create policy "Users can view their own registrations"
  on public.event_registrations for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "Users can register themselves"
  on public.event_registrations for insert
  to authenticated
  with check (user_id = (select auth.uid()));

-- Attendance and payment are the admin's to set.
create policy "Only admins can update registrations"
  on public.event_registrations for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users can cancel before the event starts"
  on public.event_registrations for delete
  to authenticated
  using (
    public.is_admin()
    or (
      user_id = (select auth.uid())
      and exists (
        select 1 from public.events e
        where e.id = event_id and e.starts_at > now()
      )
    )
  );

-- Gatekeeper for registration. The insert policy only proves "this row is mine"; whether
-- registration is open at all, and whether the last seat is still free, has to be decided
-- against the event row under a lock, or two simultaneous registrations both read the
-- same pre-full count and overfill the event.
create or replace function public.event_registrations_before_insert()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  e record;
begin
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

create trigger event_registrations_check_before_insert
  before insert on public.event_registrations
  for each row execute function public.event_registrations_before_insert();

-- SECURITY DEFINER so the counter update bypasses the admin-only UPDATE policy on events,
-- the same arrangement material_likes uses.
create or replace function public.event_registrations_after_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    update public.events
      set registration_count = registration_count + 1
      where id = new.event_id;
    return new;
  else
    update public.events
      set registration_count = greatest(registration_count - 1, 0)
      where id = old.event_id;
    return old;
  end if;
end;
$function$;

create trigger event_registrations_after_insert
  after insert on public.event_registrations
  for each row execute function public.event_registrations_after_change();

create trigger event_registrations_after_delete
  after delete on public.event_registrations
  for each row execute function public.event_registrations_after_change();


create table public.event_feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index event_feedback_event_idx on public.event_feedback (event_id, created_at desc);
create index event_feedback_user_idx on public.event_feedback (user_id);

alter table public.event_feedback enable row level security;

-- Authors keep seeing their own review after it is hidden, so moderation is not a
-- silent black hole.
create policy "Visible feedback is readable by everyone"
  on public.event_feedback for select
  to authenticated, anon
  using (not is_hidden or user_id = (select auth.uid()) or public.is_admin());

-- Only people who actually registered, and only once the event is over.
create or replace function public.can_review_event(p_event_id uuid)
returns boolean
language sql
security invoker
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.events e
    join public.event_registrations r on r.event_id = e.id
    where e.id = p_event_id
      and r.user_id = (select auth.uid())
      and e.status = 'published'
      and coalesce(e.ends_at, e.starts_at) < now()
  );
$$;

create policy "Attendees can review an event they attended"
  on public.event_feedback for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and not is_hidden
    and public.can_review_event(event_id)
  );

create policy "Users can edit their own review"
  on public.event_feedback for update
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Users can delete their own review"
  on public.event_feedback for delete
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- The UPDATE policy above has to let the author edit their own row, which would also let
-- them clear a moderator's hide. Same shape as prevent_role_change(): silently keep the
-- old value rather than erroring, so a legitimate rating edit still goes through.
create or replace function public.event_feedback_before_update()
returns trigger
language plpgsql
security invoker
set search_path to ''
as $function$
begin
  if new.is_hidden is distinct from old.is_hidden and not public.is_admin() then
    new.is_hidden := old.is_hidden;
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

create trigger event_feedback_guard_before_update
  before update on public.event_feedback
  for each row execute function public.event_feedback_before_update();

-- Recomputed rather than incremented: a hide/unhide flips a row in and out of the
-- aggregate, and an edit changes the rating in place, so there is no single delta to add.
create or replace function public.event_feedback_after_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_event_id uuid;
begin
  if tg_op = 'DELETE' then
    v_event_id := old.event_id;
  else
    v_event_id := new.event_id;
  end if;

  update public.events e
    set feedback_count = agg.cnt,
        rating_sum = agg.total
  from (
    select count(*)::int as cnt, coalesce(sum(rating), 0)::int as total
    from public.event_feedback
    where event_id = v_event_id and not is_hidden
  ) agg
  where e.id = v_event_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

create trigger event_feedback_after_insert
  after insert on public.event_feedback
  for each row execute function public.event_feedback_after_change();

create trigger event_feedback_after_update
  after update on public.event_feedback
  for each row execute function public.event_feedback_after_change();

create trigger event_feedback_after_delete
  after delete on public.event_feedback
  for each row execute function public.event_feedback_after_change();

-- Trigger functions must not be reachable as RPCs; only the triggers may run them.
revoke all on function public.event_registrations_before_insert() from public, anon, authenticated;
revoke all on function public.event_registrations_after_change() from public, anon, authenticated;
revoke all on function public.event_feedback_before_update() from public, anon, authenticated;
revoke all on function public.event_feedback_after_change() from public, anon, authenticated;
