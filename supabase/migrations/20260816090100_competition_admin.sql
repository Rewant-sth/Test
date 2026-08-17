-- The competition desk: scheduling, a room list, and a choice of question source.
--
-- The live quiz engine was complete and entirely invisible. Rooms could be created and played,
-- but nothing listed them, so a room stranded in `running` — a host closing their laptop
-- mid-question — stayed that way forever, an ended room's results were reachable only by
-- whoever still had the URL, and a competition could not be announced before it began, because
-- creating the room started it.
--
-- ## starts_at rather than a fourth status
--
-- A room in `lobby` with a future start is scheduled; one with a past start or none is open
-- now. A fourth enum value would have turned every existing check of `status` into a check of
-- two things, for a distinction that is really just "is it time yet".
--
-- ## Three question sources, two nullable filters
--
-- A competition wants everything in one domain, a mix across all of them, or a few named
-- subjects inside one domain. Those are the same question asked with different amounts of
-- precision, so they are one query rather than three code paths:
--
--   category null, subjects null  -> anything published, anywhere
--   category set,  subjects null  -> the whole domain
--   category set,  subjects set   -> only those subjects
--
-- exam_category_id becomes nullable to carry the mixed case honestly. It was NOT NULL because
-- every room used to belong to exactly one domain; a mixed room belongs to none, and inventing
-- a representative domain for it would be a lie the scoreboard would then repeat.
--
-- Verified after deploying: a mixed room drew ten questions from two different domains and
-- stored a null category; the listing rendered it as "Mixed — all domains".

alter table public.live_quizzes
  alter column exam_category_id drop not null;

alter table public.live_quizzes
  add column if not exists starts_at timestamptz,
  add column if not exists subject_ids uuid[];

comment on column public.live_quizzes.exam_category_id is
  'The domain the questions came from, or null for a mixed room drawing across all of them.';
comment on column public.live_quizzes.starts_at is
  'When the room opens, for competitions announced in advance. Null means it is open as soon '
  'as it exists. A lobby room with a future starts_at is what the admin calls "scheduled".';
comment on column public.live_quizzes.subject_ids is
  'The subjects the questions were restricted to, when the room was built that way. Kept for '
  'the record: the question list is fixed at creation, so this is what it was drawn from '
  'rather than anything consulted later.';

create index if not exists live_quizzes_schedule_idx
  on public.live_quizzes (status, starts_at desc nulls last);

create or replace function public.live_create_scoped(
  p_title text,
  p_exam_category_id uuid default null,
  p_subject_ids uuid[] default null,
  p_count integer default 10,
  p_seconds integer default 30
)
returns table(id uuid, code text)
language plpgsql
security definer
set search_path to ''
as $function$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  picked uuid[];
  new_code text;
  attempts integer := 0;
  subjects uuid[] := nullif(p_subject_ids, '{}');
begin
  if uid is null or not public.is_admin() then
    raise exception 'Only an admin can open a live room';
  end if;

  p_count := least(greatest(coalesce(p_count, 10), 1), 50);
  p_seconds := least(greatest(coalesce(p_seconds, 30), 10), 180);

  -- Subjects belong to a domain, so naming both and having them disagree is a mistake worth
  -- refusing rather than silently resolving one way or the other.
  if subjects is not null and p_exam_category_id is not null and exists (
    select 1 from public.subjects s
    where s.id = any(subjects) and s.exam_category_id <> p_exam_category_id
  ) then
    raise exception 'Those subjects are not all in that domain';
  end if;

  select array_agg(picked_id) into picked
  from (
    select q.id as picked_id
    from public.quiz_questions q
    where q.status = 'published'
      and (p_exam_category_id is null or q.exam_category_id = p_exam_category_id)
      and (subjects is null or q.subject_id = any(subjects))
    order by random()
    limit p_count
  ) chosen;

  if picked is null or array_length(picked, 1) = 0 then
    raise exception 'Nothing published matches that selection';
  end if;

  loop
    attempts := attempts + 1;
    new_code := (
      select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
                               (floor(random() * 32) + 1)::integer, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from public.live_quizzes lq where lq.code = new_code);
    if attempts > 20 then
      raise exception 'Could not allocate a room code';
    end if;
  end loop;

  return query
  insert into public.live_quizzes
    (code, title, exam_category_id, subject_ids, seconds_per_question, question_ids, host_id)
  values (new_code, p_title, p_exam_category_id, subjects, p_seconds, picked, uid)
  returning live_quizzes.id, live_quizzes.code;
end;
$function$;

grant execute on function public.live_create_scoped(text, uuid, uuid[], integer, integer) to authenticated;

-- Every room, with the numbers that say whether it worked.
--
-- Participant and answer counts are aggregated here rather than fetched per room, because a
-- list of twenty rooms would otherwise be forty round trips — the same N+1 that was in the
-- profile page. The winner's name comes through the public projection: an admin page is no
-- reason to undo somebody's anonymity, and it is the name on the scoreboard anyway.
create or replace function public.admin_live_rooms(p_limit integer default 50)
returns table(
  id uuid, code text, title text, status text, category_name text,
  question_count integer, seconds_per_question integer, current_index integer,
  starts_at timestamptz, created_at timestamptz, host_name text,
  participants integer, answers integer, top_name text, top_score integer
)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  return query
  select
    q.id, q.code, q.title, q.status::text,
    coalesce(
      c.name || coalesce(
        ' · ' || (select string_agg(s.name, ', ' order by s.name)
                    from public.subjects s where s.id = any(q.subject_ids)),
        ''),
      'Mixed — all domains'
    ),
    coalesce(array_length(q.question_ids, 1), 0),
    q.seconds_per_question, q.current_index, q.starts_at, q.created_at,
    -- "Unknown" is reserved for a host whose row is gone. A host who never set a display name
    -- is not unknown, so it falls through to the public projection's "Player 5f28c6".
    coalesce(nullif(hp.display_name, ''), hpi.public_name, 'Unknown'),
    (select count(*)::integer from public.live_participants lp where lp.quiz_id = q.id),
    (select count(*)::integer from public.live_answers la where la.quiz_id = q.id),
    (select coalesce(pi.public_name, 'Player')
       from public.live_participants lp
       left join public.player_identities pi on pi.user_id = lp.user_id
      where lp.quiz_id = q.id
      order by lp.score desc, lp.correct desc, lp.joined_at
      limit 1),
    (select lp.score from public.live_participants lp
      where lp.quiz_id = q.id
      order by lp.score desc, lp.correct desc, lp.joined_at
      limit 1)
  from public.live_quizzes q
  left join public.exam_categories c on c.id = q.exam_category_id
  left join public.profiles hp on hp.id = q.host_id
  left join public.player_identities hpi on hpi.user_id = q.host_id
  order by
    case q.status when 'running' then 0 when 'lobby' then 1 else 2 end,
    coalesce(q.starts_at, q.created_at) desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

grant execute on function public.admin_live_rooms(integer) to authenticated;

-- Remove a room and everything it produced. A function rather than a delete through PostgREST
-- because live_answers and live_participants have no cascade from live_quizzes, so deleting
-- the room alone would leave orphaned rows belonging to nothing.
create or replace function public.admin_live_delete(p_quiz_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  delete from public.live_answers where quiz_id = p_quiz_id;
  delete from public.live_participants where quiz_id = p_quiz_id;
  delete from public.live_quizzes where id = p_quiz_id;
end;
$$;

grant execute on function public.admin_live_delete(uuid) to authenticated;
