-- Published YouTube videos, chosen by an admin for the landing page.
--
-- Not public.streams, though both hold a YouTube link. A stream is a time — it is scheduled,
-- goes live, ends, and stops being interesting afterwards, which is what its status enum and
-- starts_at exist for. A video is a permanent thing with no clock attached, and the only
-- question about it is which ones to show and in what order. Reusing streams would mean a
-- status and a start time sitting meaningless on every row, and the landing page filtering
-- them back out again.
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  description text check (description is null or char_length(description) <= 2000),
  -- Whatever the admin pastes: a watch link, a share link, a /live/ URL. Parsed into an id by
  -- youtubeVideoId() in the app, where a format YouTube changes later is a one-line fix
  -- rather than a migration. Same reasoning as public.streams.url.
  url text not null check (char_length(url) between 5 and 2000),
  -- Manual ordering, because "top 5" is an editorial choice rather than a property of the
  -- video. Lower sorts first; created_at breaks ties, so leaving every position at its
  -- default gives newest-first without the admin having to number anything.
  position integer not null default 0,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Serves the landing page's only query: the first few by position, newest first within a
-- position.
create index if not exists videos_position_idx
  on public.videos (position, created_at desc);

alter table public.videos enable row level security;

create policy "Videos are viewable by everyone"
  on public.videos for select
  to authenticated, anon
  using (true);

create policy "Only admins can manage videos"
  on public.videos for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
