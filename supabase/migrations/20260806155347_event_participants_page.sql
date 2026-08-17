-- One page of participants, with the numbers the page needs, in one round trip.
--
-- Until now the desk loaded every registration for an event and did the search and the stat
-- tiles in JavaScript. At 178 people that was 1.6 MB of HTML per render, and every star
-- click re-rendered it. Paging needs the filter to move into SQL, and once it is here the
-- counts have to come with it — a page of 50 cannot count the other 128.
--
-- SECURITY INVOKER, so RLS decides what is visible exactly as it does today: staff see the
-- event, a participant sees only their own row. This function grants nothing.
--
-- The counts are window aggregates over the filtered set rather than a second query: they
-- are computed on the same scan that produces the page, and they describe what the search
-- matched rather than what fits on screen.
create or replace function public.event_participants(
  p_event_id uuid,
  p_query text default null,
  p_starred_only boolean default false,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  full_name text,
  email text,
  phone text,
  college text,
  note text,
  attendance public.event_attendance,
  payment_status public.event_payment_status,
  confirmation_email_sent_at timestamptz,
  created_at timestamptz,
  display_name text,
  is_starred boolean,
  total_count integer,
  attended_count integer,
  no_show_count integer,
  unpaid_count integer,
  mail_pending_count integer,
  starred_count integer
)
language sql
security invoker
stable
set search_path = ''
as $function$
  with matched as (
    select
      r.id,
      r.full_name,
      r.email,
      r.phone,
      r.college,
      r.note,
      r.attendance,
      r.payment_status,
      r.confirmation_email_sent_at,
      r.created_at,
      p.display_name,
      (s.registration_id is not null) as is_starred
    from public.event_registrations r
    left join public.profiles p on p.id = r.user_id
    left join public.event_question_stars s on s.registration_id = r.id
    where r.event_id = p_event_id
      -- The search text is a parameter, never spliced into a filter expression. The
      -- JavaScript version it replaces had to avoid PostgREST's `or(...)` grammar for
      -- exactly this reason: a comma or a parenthesis in a name would have changed the
      -- query rather than been searched for.
      and (
        p_query is null
        or btrim(p_query) = ''
        or r.full_name ilike '%' || p_query || '%'
        or r.email ilike '%' || p_query || '%'
        or r.phone ilike '%' || p_query || '%'
        or r.college ilike '%' || p_query || '%'
        or p.display_name ilike '%' || p_query || '%'
      )
      and (not p_starred_only or s.registration_id is not null)
  )
  select
    m.*,
    count(*) over ()::integer,
    count(*) filter (where m.attendance = 'attended') over ()::integer,
    count(*) filter (where m.attendance = 'no_show') over ()::integer,
    count(*) filter (where m.payment_status = 'unpaid') over ()::integer,
    count(*) filter (where m.confirmation_email_sent_at is null) over ()::integer,
    count(*) filter (where m.is_starred) over ()::integer
  from matched m
  -- Registration order: an attendance sheet reads in the order people signed up.
  order by m.created_at
  limit greatest(p_limit, 0)
  offset greatest(p_offset, 0);
$function$;

revoke all on function public.event_participants(uuid, text, boolean, integer, integer)
  from public, anon;
grant execute on function public.event_participants(uuid, text, boolean, integer, integer)
  to authenticated;

-- The "Starred n" chip counts the whole event, not the filtered page, so it cannot come off
-- the window aggregate above. One cheap indexed count instead.
create or replace function public.event_starred_count(p_event_id uuid)
returns integer
language sql
security invoker
stable
set search_path = ''
as $function$
  select count(*)::integer
  from public.event_question_stars
  where event_id = p_event_id;
$function$;

revoke all on function public.event_starred_count(uuid) from public, anon;
grant execute on function public.event_starred_count(uuid) to authenticated;
