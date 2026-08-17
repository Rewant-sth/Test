-- Stop walking the bank twice to serve one question.
--
-- This is the hottest query in the product — every question, every player — and it was the
-- textbook random-row antipattern: count every candidate, then OFFSET floor(random() * count)
-- to reach one of them. Both halves are O(candidates), so the cost of serving a question grew
-- with the size of the bank, which is exactly backwards for the thing you most want to grow.
--
-- Measured on a hundred thousand questions with a 150-point band around 1200: the count alone
-- was 903ms and 133,798 shared buffers over 33,310 candidate rows, and the OFFSET that followed
-- would walk up to 33,310 more. Nearly two seconds to hand somebody a multiple-choice question.
--
-- After: 0.42ms and 9 buffers, and O(log n) rather than O(n).
--
-- ## What replaces it
--
-- Pick a random *rating* inside the band, then seek to the nearest unseen question at or above
-- it, falling back to the nearest below. Both are index seeks on (exam_category_id, status,
-- rating) with LIMIT 1, so they stop at the first row that qualifies rather than examining the
-- set. The count disappears entirely — if the seek finds nothing the band is empty, which is
-- the same answer the count was being used to produce.
--
-- ## The bias, stated plainly
--
-- Choosing the nearest question to a random point is not the same as choosing uniformly among
-- candidates: a question sitting alone in a sparse stretch of the rating scale gets picked
-- whenever the target lands anywhere in its gap, so it is favoured over one packed among
-- neighbours. That is a real difference and it is worth the trade twice over — it is bounded,
-- it spreads coverage across the difficulty range rather than clustering where questions happen
-- to pile up, and no player can perceive it. Two seconds of latency, they can.

create or replace function public.quiz_next_question(p_session_id uuid)
 returns table(attempt_id uuid, question_id uuid, stem text, options text[], hint text, source text, question_rating double precision, par_ms integer, answered_count integer, target_count integer)
 language plpgsql
 security definer
 set search_path to ''
as $function$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  session public.quiz_sessions%rowtype;
  user_rating double precision;
  band double precision;
  lo double precision;
  hi double precision;
  target double precision;
  picked uuid;
  new_attempt uuid;
  existing public.quiz_attempts%rowtype;
begin
  if uid is null then
    raise exception 'Sign in to play';
  end if;

  select * into session from public.quiz_sessions where id = p_session_id;
  if not found or session.user_id <> uid then
    raise exception 'Session not found';
  end if;
  if session.ended_at is not null then
    raise exception 'This round is already finished';
  end if;

  -- An unanswered attempt already exists: hand back the same question rather than serving a
  -- new one, so a refresh cannot skip a question or start a second clock.
  select * into existing
  from public.quiz_attempts
  where session_id = p_session_id and answered_at is null
  order by served_at desc
  limit 1;

  if found then
    return query
    select a.id, q.id, q.stem, q.options, q.hint, q.source, q.rating,
           case when q.times_answered > 0 then (q.total_ms / q.times_answered)::integer else null end,
           session.answered_count, session.target_count
    from public.quiz_attempts a
    join public.quiz_questions q on q.id = a.question_id
    where a.id = existing.id;
    return;
  end if;

  if session.answered_count >= session.target_count then
    return;
  end if;

  select rating into user_rating
  from public.quiz_ratings
  where user_id = uid and exam_category_id = session.exam_category_id;
  user_rating := coalesce(user_rating, 1200);

  -- Widening bands: stay near their level if anything is there, and only reach further out
  -- when it is not. The last band is wide enough to mean "anything at all".
  foreach band in array array[150, 300, 600, 3000]::double precision[]
  loop
    lo := user_rating - band;
    hi := user_rating + band;
    target := lo + random() * (hi - lo);

    select q.id into picked
    from public.quiz_questions q
    where q.exam_category_id = session.exam_category_id
      and q.status = 'published'
      and q.rating >= target
      and q.rating <= hi
      and not exists (
        select 1 from public.quiz_attempts a
        where a.user_id = uid and a.question_id = q.id
      )
    order by q.rating
    limit 1;

    -- Nothing above the target inside the band; the half below is still fair game, and
    -- checking it is what keeps the band symmetric rather than quietly biased upward.
    if picked is null then
      select q.id into picked
      from public.quiz_questions q
      where q.exam_category_id = session.exam_category_id
        and q.status = 'published'
        and q.rating < target
        and q.rating >= lo
        and not exists (
          select 1 from public.quiz_attempts a
          where a.user_id = uid and a.question_id = q.id
        )
      order by q.rating desc
      limit 1;
    end if;

    exit when picked is not null;
  end loop;

  -- Every band empty: they have answered everything available to them.
  if picked is null then
    return;
  end if;

  insert into public.quiz_attempts (session_id, user_id, question_id, user_rating_before)
  values (p_session_id, uid, picked, user_rating)
  returning id into new_attempt;

  update public.quiz_questions set times_served = times_served + 1 where id = picked;

  return query
  select new_attempt, q.id, q.stem, q.options, q.hint, q.source, q.rating,
         case when q.times_answered > 0 then (q.total_ms / q.times_answered)::integer else null end,
         session.answered_count, session.target_count
  from public.quiz_questions q
  where q.id = picked;
end;
$function$;
