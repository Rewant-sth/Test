-- Public identity, and an anonymity toggle that is actually true.
--
-- ## Why this is not a display setting
--
-- `profiles` was readable by everyone — `using (true)` — so every display name in the database
-- could be listed by anyone with the anon key, signed in or not. A "hide my name" switch that
-- only changed what the leaderboard rendered would leave that completely intact: the name would
-- still be one request away. So the switch is enforced where the data is.
--
-- Two changes make it real.
--
-- *Profiles stop being world-readable.* You can read your own row, admins can read any, and
-- everyone else can read only players who have not asked to be hidden.
--
-- *A public projection carries what is safe to publish.* `player_identities` holds a handle, a
-- display name already resolved for anonymity, and an avatar that is null when hidden — and
-- nothing else. Every part of the app that shows one player to another reads this table and
-- never `profiles`, so there is no code path that can leak a name by forgetting to check a flag.
--
-- The projection is denormalised on purpose. It could have been a view over `profiles` with
-- `security_invoker = false`, but that is a view that quietly bypasses RLS, and the next person
-- to add a column to it would have to notice that. A table with a trigger states the same thing
-- in a way that cannot be widened by accident.

alter table public.profiles
  add column if not exists alias text,
  add column if not exists handle text,
  add column if not exists is_anonymous boolean not null default false;

-- Handles are the public URL, so they are unique and case-insensitively so: /players/momo-guru
-- and /players/Momo-Guru must not be two different people.
create unique index if not exists profiles_handle_key on public.profiles (lower(handle));

comment on column public.profiles.alias is
  'A playful Nepali nickname, shown instead of the real name when is_anonymous. Every player '
  'gets one at onboarding so that turning anonymity on never leaves them nameless.';
comment on column public.profiles.handle is
  'Slug for /players/<handle>. Derived from the alias, so the URL never carries a real name.';

create table if not exists public.player_identities (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  handle text not null,
  -- Already resolved: the alias when hidden, the real name when not. Consumers never choose.
  public_name text not null,
  avatar_url text,
  is_anonymous boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists player_identities_handle_key
  on public.player_identities (lower(handle));

alter table public.player_identities enable row level security;

drop policy if exists "Player identities are public" on public.player_identities;
create policy "Player identities are public"
  on public.player_identities for select
  to anon, authenticated
  using (true);

-- Writes only ever happen through the trigger below, which runs as the definer.
revoke insert, update, delete on public.player_identities from anon, authenticated;

-- Recompute one player's public projection from their profile.
create or replace function public.sync_player_identity()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  row_handle text;
  row_alias text;
begin
  -- Somebody with neither an alias nor a name still needs a stable public identity, or they
  -- would vanish from the board they are ranked on. The id fragment is not guessable back to
  -- anything and reads as a placeholder, which is what it is until onboarding assigns one.
  row_alias := coalesce(nullif(new.alias, ''), nullif(new.display_name, ''), 'Player ' || left(new.id::text, 6));
  row_handle := coalesce(nullif(new.handle, ''), 'player-' || left(new.id::text, 8));

  insert into public.player_identities (user_id, handle, public_name, avatar_url, is_anonymous)
  values (
    new.id,
    row_handle,
    case when new.is_anonymous then row_alias else coalesce(nullif(new.display_name, ''), row_alias) end,
    -- An avatar identifies as surely as a name, so anonymity drops it too.
    case when new.is_anonymous then null else new.avatar_url end,
    new.is_anonymous
  )
  on conflict (user_id) do update
  set handle = excluded.handle,
      public_name = excluded.public_name,
      avatar_url = excluded.avatar_url,
      is_anonymous = excluded.is_anonymous;

  return new;
end;
$$;

drop trigger if exists sync_player_identity_on_profile on public.profiles;
create trigger sync_player_identity_on_profile
  after insert or update of display_name, avatar_url, alias, handle, is_anonymous
  on public.profiles
  for each row execute function public.sync_player_identity();

-- Backfill everyone who already exists.
insert into public.player_identities (user_id, handle, public_name, avatar_url, is_anonymous)
select
  p.id,
  'player-' || left(p.id::text, 8),
  coalesce(nullif(p.display_name, ''), 'Player ' || left(p.id::text, 6)),
  p.avatar_url,
  false
from public.profiles p
on conflict (user_id) do nothing;

-- Now that the public projection exists, profiles can stop being a public directory.
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable unless hidden"
  on public.profiles for select
  to anon, authenticated
  using (
    not is_anonymous
    or id = (select auth.uid())
    or public.is_admin()
  );

-- Onboarding answers. Not derivable from anything: they are what somebody told us.
alter table public.quiz_preferences
  add column if not exists primary_category_id uuid references public.exam_categories(id) on delete set null,
  add column if not exists experience text,
  add column if not exists onboarded_at timestamptz;

alter table public.quiz_preferences
  drop constraint if exists quiz_preferences_experience_check;
alter table public.quiz_preferences
  add constraint quiz_preferences_experience_check
  check (experience is null or experience in ('new', 'studying', 'retaking'));

comment on column public.quiz_preferences.onboarded_at is
  'Set when the player finishes or skips /arena/start. Null means they have not been asked yet; '
  'it is never re-asked, because a form you already dismissed reappearing is the fastest way to '
  'lose somebody.';
