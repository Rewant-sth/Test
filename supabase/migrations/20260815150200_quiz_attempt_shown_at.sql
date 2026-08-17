-- Separate "the server handed this over" from "the reader saw it".
--
-- The runner fetched the next question only after the reader pressed Next, so every question
-- began with a wait on a round trip to Tokyo. The obvious fix is to fetch it during the result
-- screen, while they are reading the explanation — but quiz_next_question creates the attempt
-- and served_at starts the clock, so prefetching would silently charge somebody fifteen seconds
-- of reading an explanation against the next question they had not seen yet.
--
-- So the clock moves to where it belonged anyway. served_at stays what it always was: when the
-- row was created. shown_at is when the question actually reached the screen, and elapsed is
-- measured from that. This is strictly more accurate than before even without prefetching —
-- the old measure charged the reader for the network latency of delivering the question.
-- Measured on a real round: 1.54s of delivery latency that used to count against the player.
--
-- ## What stops this being a way to buy time
--
-- The client decides when to say "shown", so left alone it could say so late and make every
-- answer look instant. Three things bound it: shown_at is accepted once and never moved again,
-- it cannot be earlier than served_at, and it cannot be more than a minute after it — a
-- prefetch that has not landed in sixty seconds has failed, not succeeded slowly.
--
-- The remaining exposure is up to a minute of un-clocked thinking, and it is worth being
-- precise about what that costs: nothing in the ranking. Boards order by rating, which is Elo
-- over question difficulty, then by answers taken. Time is shown as a pace figure for the
-- player's own benefit and is not ranked on, so the worst available outcome here is lying to
-- yourself about your own speed.

alter table public.quiz_attempts
  add column if not exists shown_at timestamptz;

comment on column public.quiz_attempts.shown_at is
  'When the question reached the screen. Elapsed time is measured from here, falling back to '
  'served_at. Write-once and clamped to [served_at, served_at + 1 minute] by quiz_mark_shown.';

create or replace function public.quiz_mark_shown(p_attempt_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    return;
  end if;

  update public.quiz_attempts
  set shown_at = least(now(), served_at + interval '1 minute')
  where id = p_attempt_id
    and user_id = uid
    -- Write-once, and never after the fact: an answered attempt's clock is already settled.
    and shown_at is null
    and answered_at is null;
end;
$$;

grant execute on function public.quiz_mark_shown(uuid) to authenticated;

-- quiz_submit_answer, reproduced in full because Postgres has no way to patch one line of it.
-- The only change is that `spent` is measured from coalesce(shown_at, served_at).

CREATE OR REPLACE FUNCTION public.quiz_submit_answer(p_attempt_id uuid, p_choice integer)
 RETURNS TABLE(is_correct boolean, correct_index integer, explanation text, elapsed_ms integer, rating_delta double precision, new_rating double precision, answered_count integer, target_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  attempt public.quiz_attempts%rowtype;
  question public.quiz_questions%rowtype;
  session public.quiz_sessions%rowtype;
  rating_row public.quiz_ratings%rowtype;
  expected double precision;
  actual double precision;
  k_user double precision;
  k_question double precision;
  delta double precision;
  updated_rating double precision;
  spent integer;
  answered_right boolean;
begin
  if uid is null then
    raise exception 'Sign in to play';
  end if;

  select * into attempt from public.quiz_attempts where id = p_attempt_id;
  if not found or attempt.user_id <> uid then
    raise exception 'Attempt not found';
  end if;

  select * into question from public.quiz_questions where id = attempt.question_id;
  select * into session from public.quiz_sessions where id = attempt.session_id;

  if attempt.answered_at is not null then
    return query
    select attempt.is_correct, question.correct_index, question.explanation, attempt.elapsed_ms,
           coalesce(attempt.user_rating_after - attempt.user_rating_before, 0),
           coalesce(attempt.user_rating_after, 1200),
           session.answered_count, session.target_count;
    return;
  end if;

  -- From when they saw it, not from when we sent it.
  spent := public.quiz_cap_ms(
    (extract(epoch from (now() - coalesce(attempt.shown_at, attempt.served_at))) * 1000)::bigint
  );

  answered_right := (p_choice is not distinct from question.correct_index);

  select * into rating_row
  from public.quiz_ratings
  where user_id = uid and exam_category_id = session.exam_category_id;

  if not found then
    insert into public.quiz_ratings (user_id, exam_category_id)
    values (uid, session.exam_category_id)
    returning * into rating_row;
  end if;

  expected := 1.0 / (1.0 + power(10.0, (question.rating - rating_row.rating) / 400.0));
  actual := case when answered_right then 1.0 else 0.0 end;

  k_user := case
    when rating_row.solved < 30 then 40.0
    when rating_row.solved < 100 then 20.0
    else 10.0
  end;

  k_question := case when question.times_served < 50 then 24.0 else 8.0 end;

  delta := k_user * (actual - expected);
  updated_rating := rating_row.rating + delta;

  update public.quiz_attempts
  set answered_at = now(),
      chosen_index = p_choice,
      is_correct = answered_right,
      elapsed_ms = spent,
      user_rating_after = updated_rating,
      question_rating_before = question.rating
  where id = p_attempt_id;

  update public.quiz_questions
  set rating = least(greatest(question.rating - k_question * (actual - expected), 400), 2600),
      times_answered = times_answered + 1,
      times_correct = times_correct + case when answered_right then 1 else 0 end,
      total_ms = total_ms + spent,
      updated_at = now()
  where id = question.id;

  update public.quiz_ratings
  set rating = updated_rating,
      solved = solved + 1,
      correct = correct + case when answered_right then 1 else 0 end,
      current_streak = case when answered_right then current_streak + 1 else 0 end,
      best_streak = greatest(best_streak, case when answered_right then current_streak + 1 else 0 end),
      total_ms = total_ms + spent,
      updated_at = now()
  where user_id = uid and exam_category_id = session.exam_category_id;

  update public.quiz_sessions
  set answered_count = answered_count + 1,
      correct_count = correct_count + case when answered_right then 1 else 0 end,
      rating_after = updated_rating
  where id = session.id
  returning * into session;

  perform public.achievements_evaluate(uid);

  return query
  select answered_right, question.correct_index, question.explanation, spent,
         delta, updated_rating, session.answered_count, session.target_count;
end;
$function$;
