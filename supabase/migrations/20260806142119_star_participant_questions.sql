-- Starring a participant's question: the desk running an event marks the ones worth
-- answering live, and the host reads that list back later.
--
-- A table of its own rather than a column on event_registrations. event_viewer holds a
-- SELECT policy there and nothing else, and that is the whole point of the role — a star
-- must not become the crack that lets a read-only account write participant data. Here the
-- only thing it can write is the flag.
--
-- Stars are shared, not per-person: one row per registration, so the desk and the host see
-- the same list. starred_by is kept for attribution, not for ownership — anybody on the
-- staff can unstar what anybody else starred.
create table public.event_question_stars (
  registration_id uuid primary key
    references public.event_registrations(id) on delete cascade,
  -- Denormalised so "every starred question" is one indexed read rather than a join back
  -- through the registrations of every event. Filled by trigger, never by the client.
  event_id uuid not null references public.events(id) on delete cascade,
  starred_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index event_question_stars_event_idx
  on public.event_question_stars (event_id, created_at desc);

alter table public.event_question_stars enable row level security;

create policy "Staff can read stars"
  on public.event_question_stars for select
  to authenticated
  using (public.can_read_participants());

create policy "Staff can star"
  on public.event_question_stars for insert
  to authenticated
  with check (public.can_read_participants() and starred_by = (select auth.uid()));

create policy "Staff can unstar"
  on public.event_question_stars for delete
  to authenticated
  using (public.can_read_participants());

-- event_id is derived, never accepted from the request: a client that could choose it
-- could file a star for one event under another and move a question between lists.
create or replace function public.event_question_stars_set_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  select r.event_id into new.event_id
  from public.event_registrations r
  where r.id = new.registration_id;

  if new.event_id is null then
    raise exception 'Registration not found';
  end if;

  return new;
end;
$function$;

create trigger event_question_stars_fill_event
  before insert on public.event_question_stars
  for each row execute function public.event_question_stars_set_event();

revoke all on function public.event_question_stars_set_event() from public, anon, authenticated;
