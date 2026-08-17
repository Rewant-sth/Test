-- Scheduled YouTube streams. A stream is not an event: an event has a venue, a capacity,
-- registrations and a review afterwards, while a stream is a link and a time. Folding these
-- into public.events would mean every one of those columns sitting empty on every row, and
-- the registration triggers firing on things nobody registers for.

create type public.stream_status as enum ('scheduled', 'live', 'ended', 'cancelled');

create table public.streams (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  description text check (description is null or char_length(description) <= 2000),
  -- Whatever the admin pastes: a watch link, a live URL, a channel link. Parsing it into an
  -- id happens in the app, where a format YouTube changes later is a one-line fix rather
  -- than a migration.
  url text not null check (char_length(url) between 5 and 2000),
  starts_at timestamptz not null,
  status public.stream_status not null default 'scheduled',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Serves the one query the landing page runs: the soonest stream still worth showing.
create index streams_status_starts_at_idx on public.streams (status, starts_at);

alter table public.streams enable row level security;

-- Cancelled stays readable so somebody holding a link learns it is off, rather than
-- meeting a 404 and wondering.
create policy "Streams are viewable by everyone"
  on public.streams for select
  to authenticated, anon
  using (true);

create policy "Only admins can manage streams"
  on public.streams for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
