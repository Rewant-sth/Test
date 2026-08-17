-- A stream can belong to an event. Most will: a session is announced as an event, and the
-- stream is where it actually happens. Without the link the landing page has no way to know
-- that its featured event and its next stream are the same thing, and shows two bars
-- counting down to one session.
alter table public.streams
  add column event_id uuid references public.events(id) on delete set null;

create index streams_event_idx on public.streams (event_id);
